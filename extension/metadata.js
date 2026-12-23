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
  const MESSAGE_ROLES = ["user", "assistant", "system", "tool"];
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

  function parseMenuClock(value) {
    if (typeof value !== "string") return null;
    const label = value.replace(/\s+/gu, " ").trim();
    if (!label || label.length > 120 || /\b(?:retry|again|branch|novamente|ramificar|ramificação|copiar|copy|delete|excluir|regenerate)\b/iu.test(label)) return null;
    const match = /(?:^|[^\d])(\d{1,2})(?::|h)(\d{2})(?::\d{2})?(?:\s*([ap])\.?m\.?)?(?![\d:])/iu.exec(label);
    if (!match) return null;
    const prefix = label.slice(0, match.index), suffix = label.slice(match.index + match[0].length);
    const context = (prefix + " " + suffix).trim();
    const folded = context.normalize("NFD").replace(/[\u0300-\u036f]/gu, "").toLowerCase();
    // Accept a clock, a date/time label, or an explicit timestamp label, not
    // arbitrary numbers in a menu action. No synthetic calendar date.
    if (folded.replace(/[\s,.;:–—()|·•]+/gu, "") && !/^(?:as|at)$/u.test(folded) &&
        !/(?:\b(?:today|yesterday|hoje|ontem|monday|tuesday|wednesday|thursday|friday|saturday|sunday|segunda|terca|quarta|quinta|sexta|sabado|domingo|sent|enviad[oa]|created|criad[oa]|horario|hora|timestamp|time|date|data)\b|\b(?:jan(?:uary|eiro)?|feb(?:ruary)?|fev(?:ereiro)?|mar(?:ch|co)?|apr(?:il)?|abr(?:il)?|may|mai(?:o)?|jun(?:e|ho)?|jul(?:y|ho)?|aug(?:ust)?|ago(?:sto)?|sep(?:tember)?|set(?:embro)?|oct(?:ober)?|out(?:ubro)?|nov(?:ember|embro)?|dec(?:ember)?|dez(?:embro)?)\b|\d{1,4}[/.–-]\d{1,2})/iu.test(folded)) return null;
    let hour = Number(match[1]);
    const minute = Number(match[2]);
    if (minute > 59 || hour > 23 || (match[3] && (hour < 1 || hour > 12))) return null;
    if (match[3]) hour = hour % 12 + (match[3].toLowerCase() === "p" ? 12 : 0);
    return {display: `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`, label, source: "native-menu"};
  }

  function createSidebarDateFormatter({locale, timeZone, yesterdayLabel} = {}) {
    const clock = new Intl.DateTimeFormat(locale, {timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23"});
    const weekday = new Intl.DateTimeFormat(locale, {timeZone, weekday: "long"});
    const calendar = new Intl.DateTimeFormat("en", {timeZone, calendar: "gregory", numberingSystem: "latn", year: "numeric", month: "2-digit", day: "2-digit"});
    const relative = new Intl.RelativeTimeFormat(locale, {numeric: "auto"});
    const yesterday = typeof yesterdayLabel === "string" && yesterdayLabel ? yesterdayLabel :
      relative.format(-1, "day").replace(/^./u, first => first.toLocaleUpperCase(locale));
    const asDate = value => {
      // Accept Date instances across realms without consulting their methods.
      try {
        const milliseconds = Date.prototype.getTime.call(value);
        return Number.isFinite(milliseconds) ? new Date(milliseconds) : null;
      } catch { return parseTimestamp(value); }
    };
    const localDay = date => {
      const fields = Object.fromEntries(calendar.formatToParts(date).filter(part => ["year", "month", "day"].includes(part.type)).map(part => [part.type, part.value]));
      return {...fields, ordinal: Date.UTC(Number(fields.year), Number(fields.month) - 1, Number(fields.day)) / 86400000};
    };
    return (value, now = new Date()) => {
      const date = asDate(value);
      const reference = asDate(now);
      if (!date || !reference) return "";
      const day = localDay(date);
      // Civil-day ordinals, rather than elapsed 24-hour periods, handle local
      // midnight and both daylight-saving transitions correctly.
      const daysAgo = localDay(reference).ordinal - day.ordinal;
      if (daysAgo === 0) return clock.format(date);
      if (daysAgo === 1) return yesterday;
      if (daysAgo >= 2 && daysAgo <= 6) return weekday.format(date);
      return `${day.day}/${day.month}/${day.year.padStart(4, "0")}`;
    };
  }

  function readDate(record, fields) {
    for (const field of fields) {
      if (!has(record, field)) continue;
      const date = parseTimestamp(record[field]);
      if (date) return date.getTime();
    }
    return null;
  }

  function mergeTime(map, id, timestamp, revision, role) {
    const previous = map.get(id);
    if (!previous || revision >= previous.revision) map.set(id, {timestamp, revision, role: role ?? previous?.role});
  }

  function collectRecord(record, conversations, messages, messageContext = false, revision = 0) {
    if (!object(record)) return;
    const id = identity(record.id);
    if (!id) return;
    const created = readDate(record, CREATE_FIELDS);
    const updated = readDate(record, UPDATE_FIELDS);
    const role = (object(record.author) ? record.author.role : undefined) ?? record.role;
    if (created !== null && (messageContext || MESSAGE_ROLES.includes(role))) {
      // Preserve a known author when a later timestamp correction omits it.
      // An explicit unsupported role must not become an untyped fallback.
      const indexedRole = role == null ? undefined : typeof role === "string" ? role : "unknown";
      mergeTime(messages, id, created, revision, indexedRole);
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

  function ownData(value, key) {
    if (!value || (typeof value !== "object" && typeof value !== "function")) return undefined;
    try {
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      return descriptor && has(descriptor, "value") ? descriptor.value : undefined;
    } catch { return undefined; }
  }

  // Firefox hides page expandos from isolated content scripts. Its native
  // unwrap API is used only on an already recognized message's DOM hosts.
  // Page metadata is then read through data descriptors; page getters and
  // methods, Fiber state/hooks and global application stores are never read.
  const unwrapNative = typeof globalThis.XPCNativeWrapper === "function" ? ownData(globalThis.XPCNativeWrapper, "unwrap") : null;
  function pageHost(node) {
    try { return typeof unwrapNative === "function" ? unwrapNative(node) : (ownData(node, "wrappedJSObject") || node); } catch { return null; }
  }

  function messageAt(node, options) {
    const role = options?.role;
    const ids = options?.ids;
    if (!node || node.nodeType !== 1 || !Array.isArray(ids) || !["user", "assistant"].includes(role)) return null;
    const wanted = new Set(ids.slice(0, 32).map(identity).filter(Boolean));
    if (!wanted.size) return null;
    const roots = [];
    const hosts = [];
    const hostSet = new Set();
    let boundary;
    try {
      boundary = node.closest('[data-virtualized-turn], [data-testid^="conversation-turn-"], main, [role="main"]');
      // The supplied Work DOM has ten user-message wrappers and seven
      // assistant-message wrappers before the virtualized-turn boundary.
      for (let host = node, count = 0; host && count < 16; host = host.parentElement, count++) {
        if (host === boundary && host !== node) break;
        const exposed = pageHost(host);
        if (exposed) { hosts.push(exposed); hostSet.add(exposed); }
        if (host === boundary) break;
      }
    } catch { return null; }
    const boundaryHost = boundary ? pageHost(boundary) : null;
    const fibers = new Set();
    for (const host of hosts) {
      let names;
      try { names = Object.getOwnPropertyNames(host); } catch { continue; }
      if (names.length > 256) continue;
      for (const name of names) {
        if (/^__reactProps\$/u.test(name)) {
          const props = ownData(host, name);
          if (props && typeof props === "object") roots.push(props);
        }
      }
      // The host's own props are more specific than an ancestor's Fiber props,
      // regardless of the order in which React attached its expando names.
      for (const name of names) {
        if (/^__reactFiber\$/u.test(name)) {
          let fiber = ownData(host, name);
          while (fiber && typeof fiber === "object" && !fibers.has(fiber) && fibers.size < 48) {
            fibers.add(fiber);
            const tag = ownData(fiber, "tag");
            const state = ownData(fiber, "stateNode");
            // HostRoot/Portal and the shared outer turn are strict boundaries.
            if (tag === 3 || tag === 4 || (state === boundaryHost && !hostSet.has(state)) ||
              ((tag === 5 || tag === 6) && state && !hostSet.has(state))) break;
            const props = ownData(fiber, "memoizedProps");
            if (props && typeof props === "object") roots.push(props);
            fiber = ownData(fiber, "return");
          }
        }
      }
    }
    // React's props/Fiber details are a compatibility fallback, not a public
    // application API. Read only bounded message-shaped records and fail closed
    // if their original creation time, exact identity or role is unavailable.
    const fields = ["message", "messages", "messageData", "response", "assistantResponse", "assistantMessage", "acceptedPrompt", "userMessage", "prompt", "item", "items", "data", "props", "children"];
    const visited = new Map();
    let visits = 0;
    for (const root of roots) {
      const queue = [{value: root, depth: 0, inheritedRole: null}];
      const matches = new Map();
      let cursor = 0;
      for (; cursor < queue.length && visits < 128; cursor++) {
        const {value, depth, inheritedRole} = queue[cursor];
        if (!value || typeof value !== "object" || depth > 6) continue;
        let array;
        try { array = Array.isArray(value); } catch { continue; }
        const authorRole = ownData(ownData(value, "author"), "role");
        const declaredRole = authorRole ?? ownData(value, "role");
        const actualRole = declaredRole ?? inheritedRole;
        const context = ["user", "assistant"].includes(actualRole) ? actualRole : "untyped";
        const roles = visited.get(value) || new Set();
        if (roles.has(context)) continue;
        roles.add(context);
        visited.set(value, roles);
        visits++;
        const id = ["id", "message_id", "messageId"].map(field => identity(ownData(value, field))).find(candidate => wanted.has(candidate));
        if (id && actualRole === role) {
          for (const field of CREATE_FIELDS) {
            const date = parseTimestamp(ownData(value, field));
            if (!date) continue;
            if (wanted.size === 1) return date;
            if (!matches.has(id)) matches.set(id, date);
            // Multiple compatible IDs in one source cannot identify this bubble.
            if (matches.size > 1) return null;
            break;
          }
        }
        if (depth === 6) continue;
        if (array) {
          const length = ownData(value, "length");
          for (let index = 0; Number.isInteger(length) && index < Math.min(length, 48); index++) {
            const child = ownData(value, String(index));
            if (child && typeof child === "object") queue.push({value: child, depth: depth + 1, inheritedRole});
          }
        } else {
          for (const field of fields) {
            const child = ownData(value, field);
            if (!child || typeof child !== "object") continue;
            const fieldRole = ["acceptedPrompt", "userMessage"].includes(field) ? "user" :
              ["assistantResponse", "assistantMessage"].includes(field) ? "assistant" : actualRole;
            queue.push({value: child, depth: depth + 1, inheritedRole: fieldRole});
          }
        }
      }
      if (cursor < queue.length) return null; // A partial scan cannot establish uniqueness.
      if (matches.size === 1) return matches.values().next().value;
    }
    return null;
  }

  // Some Radix menus already contain their timestamp JSX before they are
  // mounted. Read only the local action group, its React props and children.
  // No hooks, stores, handlers, getters or executable page code are used.
  function menuClockAt(trigger, group) {
    if (!trigger || !group?.contains(trigger)) return null;
    const roots = [], hosts = new Set(), fibers = new Set();
    for (let node = trigger, depth = 0; node && depth < 8; node = node.parentElement, depth++) {
      const exposed = pageHost(node);
      if (exposed) hosts.add(exposed);
      if (node === group) break;
    }
    const boundary = pageHost(group);
    if (!hosts.has(boundary)) return null;
    for (const host of hosts) {
      let names;
      try { names = Object.getOwnPropertyNames(host); } catch { continue; }
      if (names.length > 256) continue;
      for (const name of names) {
        if (/^__reactProps\$/u.test(name)) roots.push(ownData(host, name));
        if (!/^__reactFiber\$/u.test(name)) continue;
        for (let fiber = ownData(host, name); fiber && typeof fiber === "object" && !fibers.has(fiber) && fibers.size < 32; fiber = ownData(fiber, "return")) {
          const tag = ownData(fiber, "tag"), state = ownData(fiber, "stateNode");
          if (tag === 3 || tag === 4 || ((tag === 5 || tag === 6) && state && !hosts.has(state))) break;
          fibers.add(fiber);
          roots.push(ownData(fiber, "memoizedProps"));
          if (state === boundary) break;
        }
      }
    }
    const seen = new Set(), values = new Map();
    const queue = roots.map(value => ({value, depth: 0}));
    let cursor = 0;
    for (; cursor < queue.length && cursor < 240; cursor++) {
      const {value, depth} = queue[cursor];
      const stamp = parseMenuClock(value);
      if (stamp) { values.set(stamp.display, stamp); continue; }
      if (!value || typeof value !== "object" || depth > 10 || seen.has(value)) continue;
      seen.add(value);
      let array;
      try { array = Array.isArray(value); } catch { continue; }
      if (array) {
        const length = ownData(value, "length");
        if (Number.isInteger(length) && length <= 64) for (let index = 0; index < length; index++) queue.push({value: ownData(value, String(index)), depth: depth + 1});
      } else {
        for (const field of ["props", "children", "title", "aria-label", "label", "timestampLabel", "formattedTimestamp", "formattedTime"]) {
          const child = ownData(value, field);
          if (typeof child === "string" || (child && typeof child === "object")) queue.push({value: child, depth: depth + 1});
        }
      }
    }
    return cursor === queue.length && values.size === 1 ? values.values().next().value : null;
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
    const message = (id, options) => {
      const record = identity(id) ? messages.get(id) : null;
      if (!record || !Number.isFinite(record.timestamp)) return null;
      if (options !== undefined) {
        const role = options?.role;
        if (!MESSAGE_ROLES.includes(role) || (record.role !== role &&
          !(options.allowUntyped === true && record.role === undefined))) return null;
      }
      return new Date(record.timestamp);
    };
    refresh();
    return Object.freeze({refresh, conversation: id => lookup(conversations, id), message, messageAt});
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

  globalThis.ChatNoWhatsappMetadata = Object.freeze({parseTimestamp, parseMenuClock, menuClockAt, createSidebarDateFormatter, createTimestampIndex, createAvatarAssignments});
})();
