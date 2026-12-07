/* SPDX-License-Identifier: MIT */
(() => {
  "use strict";

  // Only original metadata is indexed. No clock-based fallback, page execution,
  // storage, network access or conversation text is exposed by this module.
  const MAX_SCRIPT = 2_000_000;
  const MAX_TEXT = 8_000_000;
  const MAX_POOL = 100_000;
  const MAX_NODES = 50_000;
  const MAX_DEPTH = 64;
  const FORBIDDEN_KEYS = new Set(["__proto__", "prototype", "constructor"]);
  const CREATE_FIELDS = ["create_time", "created_at", "createdAt"];
  const UPDATE_FIELDS = ["update_time", "updated_at", "updatedAt"];
  const has = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
  const object = value => value !== null && typeof value === "object" && !Array.isArray(value);
  const identity = value => typeof value === "string" && value.length > 0 && value.length <= 1024 && !/[\u0000-\u001f\u007f]/u.test(value) ? value : null;

  function parseTimestamp(value) {
    let milliseconds;
    if (typeof value === "number" || (typeof value === "string" && /^\d+(?:\.\d+)?$/u.test(value))) {
      const numeric = Number(value);
      milliseconds = numeric < 1e12 ? numeric * 1000 : numeric;
    } else if (typeof value === "string") {
      // A local date without an offset cannot establish the original instant.
      const parts = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d{1,9})?)?(Z|[+-]\d{2}:\d{2})$/u.exec(value);
      if (!parts) return null;
      const [, year, month, day, hour, minute, second = "0", offset] = parts;
      const days = new Date(Date.UTC(Number(year), Number(month), 0)).getUTCDate();
      if (Number(month) < 1 || Number(month) > 12 || Number(day) < 1 || Number(day) > days ||
        Number(hour) > 23 || Number(minute) > 59 || Number(second) > 59 ||
        (offset !== "Z" && (Number(offset.slice(1, 3)) > 23 || Number(offset.slice(4)) > 59))) return null;
      milliseconds = Date.parse(value);
    } else return null;
    // Reject zero/sentinel values, implausible units and numeric identifiers.
    if (!Number.isFinite(milliseconds) || milliseconds < 946684800000 || milliseconds > 4102444800000) return null;
    return new Date(milliseconds);
  }

  function readDate(record, fields) {
    for (const field of fields) {
      if (!has(record, field)) continue;
      const date = parseTimestamp(record[field]);
      if (date) return date.getTime();
    }
    return null;
  }

  function mergeTime(map, id, timestamp, revision) {
    const previous = map.get(id);
    if (!previous || revision >= previous.revision) map.set(id, {timestamp, revision});
  }

  function collectRecord(record, conversations, messages, messageContext = false, revision = 0) {
    if (!object(record)) return;
    const id = identity(record.id);
    if (!id) return;
    const created = readDate(record, CREATE_FIELDS);
    const updated = readDate(record, UPDATE_FIELDS);
    const role = object(record.author) ? record.author.role : null;
    if (created !== null && (messageContext || ["user", "assistant", "system", "tool"].includes(role))) {
      mergeTime(messages, id, created, revision);
      return;
    }
    // Conversation summaries expose their own times, never message send times.
    if (typeof record.title === "string" && (has(record, "mapping") || has(record, "current_node") ||
      (created !== null && updated !== null)) && (updated !== null || created !== null)) {
      mergeTime(conversations, id, updated ?? created, revision);
    }
  }

  function collectStructured(root, conversations, messages, revision) {
    const stack = [{value: root, depth: 0, messageContext: false}];
    const visited = new Set();
    let count = 0;
    while (stack.length && count++ < MAX_NODES) {
      const {value, depth, messageContext} = stack.pop();
      if (!value || typeof value !== "object" || depth > MAX_DEPTH || visited.has(value)) continue;
      visited.add(value);
      collectRecord(value, conversations, messages, messageContext, revision);
      for (const [key, child] of Object.entries(value)) {
        if (FORBIDDEN_KEYS.has(key) || !child || typeof child !== "object") continue;
        stack.push({value: child, depth: depth + 1, messageContext: key === "message"});
      }
    }
  }

  function collectPool(pool, revisions, conversations, messages) {
    const decoded = new Map();
    const origins = new WeakMap();
    const sourceAt = index => Number.isInteger(index) && index >= 0 && index < revisions.length ? revisions[index] : 0;
    let fields = 0;
    function resolve(index, depth = 0) {
      if (!Number.isInteger(index) || index < 0 || index >= pool.length || depth > MAX_DEPTH) return null;
      if (decoded.has(index)) return decoded.get(index);
      const value = pool[index];
      if (!value || typeof value !== "object") { decoded.set(index, value); return value; }
      if (Array.isArray(value)) {
        // Tagged objects/promises do not carry a message timestamp here. Their
        // resolved records are indexed independently from the appended pool.
        if (typeof value[0] === "string") { decoded.set(index, null); return null; }
        const array = [];
        decoded.set(index, array);
        for (const reference of value) {
          if (++fields > MAX_POOL * 8) break;
          array.push(resolve(reference, depth + 1));
        }
        return array;
      }
      const record = Object.create(null);
      decoded.set(index, record);
      let revision = sourceAt(index);
      origins.set(record, revision);
      for (const [encodedKey, reference] of Object.entries(value)) {
        if (++fields > MAX_POOL * 8) break;
        if (!/^_\d+$/u.test(encodedKey)) continue;
        const keyIndex = Number(encodedKey.slice(1));
        const key = pool[keyIndex];
        if (typeof key !== "string" || key.length > 128 || FORBIDDEN_KEYS.has(key)) continue;
        record[key] = resolve(reference, depth + 1);
        // A scalar time or ID can be interned in a different stream frame.
        // Preserve that dependency's revision without reordering the pool.
        revision = Math.max(revision, sourceAt(keyIndex), sourceAt(reference));
      }
      origins.set(record, Math.max(revision, origins.get(record.author) || 0));
      return record;
    }
    for (let index = 0; index < pool.length && fields <= MAX_POOL * 8; index++) {
      const record = resolve(index);
      collectRecord(record, conversations, messages, false, origins.get(record) || 0);
      if (object(record) && object(record.message)) {
        collectRecord(record.message, conversations, messages, true, Math.max(origins.get(record) || 0, origins.get(record.message) || 0));
      }
    }
  }

  function enqueueStrings(text) {
    // Accept only this exact data-carrying call and JSON double-quoted strings.
    // Saved JavaScript is never evaluated, compiled or injected into the page.
    const call = /^window\.__reactRouterContext\.streamController\.enqueue\s*\(\s*("(?:[^"\\]|\\.)*")\s*\)\s*;?/su;
    const chunks = [];
    let remaining = text.trim();
    while (remaining && chunks.length < 64) {
      const match = call.exec(remaining);
      if (!match) return [];
      try {
        const chunk = JSON.parse(match[1]);
        if (typeof chunk !== "string") return [];
        chunks.push(chunk);
      } catch { return []; }
      remaining = remaining.slice(match[0].length).trim();
    }
    return remaining ? [] : chunks;
  }

  function createTimestampIndex(document) {
    const conversations = new Map();
    const messages = new Map();
    let previous = [];
    let sourceRevision = 0;

    function refresh() {
      const scripts = [];
      let total = 0;
      for (const node of document.querySelectorAll("script")) {
        if (scripts.length >= 512 || node.getAttribute("src")) continue;
        const text = node.textContent || "";
        if (!text || text.length > MAX_SCRIPT) continue;
        const type = (node.getAttribute("type") || "").toLowerCase();
        const json = type === "application/json";
        if (json ? !/"(?:create_time|update_time|created_at|updated_at|createdAt|updatedAt)"/u.test(text) :
          !text.includes("window.__reactRouterContext.streamController.enqueue")) continue;
        total += text.length;
        if (total > MAX_TEXT) break;
        scripts.push({node, text, json});
      }
      // Comparing the text also detects same-length timestamp corrections.
      if (scripts.length === previous.length && scripts.every((entry, index) =>
        entry.node === previous[index].node && entry.text === previous[index].text && entry.json === previous[index].json)) return false;
      const earlier = new Map(previous.map(entry => [entry.node, entry]));
      for (const script of scripts) {
        const prior = earlier.get(script.node);
        script.revision = prior && prior.text === script.text && prior.json === script.json ? prior.revision : ++sourceRevision;
      }
      previous = scripts;
      let pool = [];
      let revisions = [];
      let pending = "";
      const segments = [];
      let frames = 0;
      const flush = () => {
        if (pool.length) collectPool(pool, revisions, conversations, messages);
        pool = [];
        revisions = [];
      };
      const takeRevision = length => {
        let revision = 0;
        while (length > 0 && segments.length) {
          const segment = segments[0];
          const consumed = Math.min(length, segment.length);
          revision = Math.max(revision, segment.revision);
          segment.length -= consumed;
          length -= consumed;
          if (!segment.length) segments.shift();
        }
        return revision;
      };
      const frame = (line, revision) => {
        if (!line || ++frames > 1024) return;
        const deferred = /^P(\d+):([\s\S]+)$/u.exec(line);
        const body = deferred ? deferred[2] : line;
        try {
          const values = JSON.parse(body);
          if (!Array.isArray(values) || values.length > MAX_POOL) return;
          if (!deferred) flush();
          else {
            const promise = pool[Number(deferred[1])];
            if (!Array.isArray(promise) || promise[0] !== "P") return;
          }
          if (pool.length + values.length > MAX_POOL) { flush(); return; }
          // Avoid an argument-count overflow even for a bounded large frame.
          for (const value of values) { pool.push(value); revisions.push(revision); }
        } catch { /* Incomplete or unsupported data does not supply a time. */ }
      };
      for (const script of scripts) {
        if (script.json) {
          try { collectStructured(JSON.parse(script.text), conversations, messages, script.revision); } catch { /* Ignore malformed JSON. */ }
          continue;
        }
        for (const chunk of enqueueStrings(script.text)) {
          pending += chunk;
          if (chunk.length) segments.push({length: chunk.length, revision: script.revision});
          if (pending.length > MAX_SCRIPT) { pending = ""; segments.length = 0; flush(); continue; }
          let newline;
          while ((newline = pending.indexOf("\n")) !== -1) {
            frame(pending.slice(0, newline), takeRevision(newline + 1));
            pending = pending.slice(newline + 1);
          }
        }
      }
      if (pending.trim()) frame(pending.trim(), takeRevision(pending.length));
      flush();
      return true;
    }

    const lookup = (map, id) => identity(id) && map.has(id) ? new Date(map.get(id).timestamp) : null;
    refresh();
    return Object.freeze({refresh, conversation: id => lookup(conversations, id), message: id => lookup(messages, id)});
  }

  function createAvatarAssignments(count = 16) {
    if (!Number.isInteger(count) || count < 1 || count > 256) throw new RangeError("Invalid local photo count");
    const assignments = new Map();
    const used = new Set();
    let overflow = count;
    return Object.freeze({
      assign(key) {
        if (typeof key !== "string" || !key) throw new TypeError("A stable conversation key is required");
        if (assignments.has(key)) return assignments.get(key);
        let hash = 2166136261;
        for (const char of key) hash = Math.imul(hash ^ char.codePointAt(0), 16777619) >>> 0;
        let index = hash % count;
        if (used.size < count) {
          while (used.has(index)) index = (index + 1) % count;
          used.add(index);
        } else index = overflow++;
        assignments.set(key, index);
        return index;
      },
    });
  }

  globalThis.ChatNoWhatsappMetadata = Object.freeze({parseTimestamp, createTimestampIndex, createAvatarAssignments});
})();
