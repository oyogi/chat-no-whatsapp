/* SPDX-License-Identifier: MIT */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../extension/metadata.js'), 'utf8');
const CREATED = '2026-11-02T09:14:00.000Z';
const UPDATED = '2026-12-06T18:47:00.000Z';
const SENT = '2026-11-02T09:15:12.000Z';

function load(globals = {}) {
  const context = vm.createContext(globals);
  vm.runInContext(source, context, { filename: 'metadata.js' });
  return context.ChatNoWhatsappMetadata;
}

function script(text, type = '') {
  return { textContent: text, getAttribute: name => name === 'type' ? type : null };
}

function documentWith(scripts) {
  return { querySelectorAll: selector => selector === 'script' ? scripts : [] };
}

const enqueue = text => `window.__reactRouterContext.streamController.enqueue(${JSON.stringify(text)});`;
const iso = date => date?.toISOString() ?? null;

// Independently authored example of the flattened, shared-reference pool found
// in React Router's JSON data stream. This contains no uploaded page data.
function hydration() {
  const pool = [];
  const interned = new Map();
  function reference(value) {
    if (value === null || value === undefined) return -5;
    if (typeof value !== 'object' && interned.has(value)) return interned.get(value);
    const index = pool.length;
    pool.push(null);
    if (Array.isArray(value)) pool[index] = value.map(reference);
    else if (typeof value === 'object') {
      const record = {};
      for (const [key, child] of Object.entries(value)) record[`_${reference(key)}`] = reference(child);
      pool[index] = record;
    } else {
      pool[index] = value;
      interned.set(value, index);
    }
    return index;
  }
  // Deferred frames refer to promises already present in the original pool.
  const firstPromise = pool.push(['P', 1]) - 1;
  const secondPromise = pool.push(['P', 2]) - 1;
  reference({ route: 'synthetic', future: null });
  const initial = `${JSON.stringify(pool)}\n`;
  let previousSize = pool.length;
  reference({ conversations: [
    { id: 'conversation-alpha', title: 'Synthetic alpha', create_time: CREATED, update_time: UPDATED, mapping: null, current_node: null },
    { id: 'conversation-beta', title: 'Synthetic beta', create_time: CREATED, update_time: CREATED, mapping: null, current_node: null },
  ] });
  const conversations = `P${firstPromise}:${JSON.stringify(pool.slice(previousSize))}\n`;
  previousSize = pool.length;
  reference({ mapping: {
    node: { message: { id: 'message-one', author: { role: 'assistant' }, create_time: SENT, update_time: UPDATED, content: { parts: ['A synthetic response.'] } } },
    explicit: { message: { id: 'message-two', create_time: CREATED } },
  } });
  const messages = `P${secondPromise}:${JSON.stringify(pool.slice(previousSize))}\n`;
  return [initial, conversations, messages];
}

test('original timestamps accept explicit instants and reject ambiguous, malformed or sentinel values', () => {
  const { parseTimestamp } = load();
  for (const value of [UPDATED, '2026-12-06T15:47:00-03:00', Date.parse(UPDATED), Date.parse(UPDATED) / 1000, String(Date.parse(UPDATED) / 1000)]) {
    assert.equal(iso(parseTimestamp(value)), UPDATED);
  }
  assert.equal(iso(parseTimestamp('2024-02-29T08:00Z')), '2024-02-29T08:00:00.000Z');
  for (const value of [null, undefined, true, [], {}, NaN, Infinity, 0, -1, 17, '18:47', '2026-12-06', '2026-12-06T18:47:00', '2026-02-30T12:00Z', '2026-13-01T12:00Z', '2026-12-00T12:00Z', '2026-12-06T24:00Z', '2026-12-06T18:61Z', '2026-12-06T18:47:60Z', '2026-12-06T18:47:00+25:00', '1999-12-31T23:59:00Z', '9999-01-01T00:00:00Z']) {
    assert.equal(parseTimestamp(value), null, `Rejected timestamp: ${String(value)}`);
  }
});

test('shared hydration frames recover exact conversation updates and separate message creation times', () => {
  const { createTimestampIndex } = load();
  const index = createTimestampIndex(documentWith(hydration().map(value => script(enqueue(value)))));
  assert.equal(iso(index.conversation('conversation-alpha')), UPDATED);
  assert.equal(iso(index.conversation('conversation-beta')), CREATED);
  assert.equal(iso(index.message('message-one')), SENT);
  assert.equal(iso(index.message('message-two')), CREATED);
  assert.equal(index.message('conversation-alpha'), null, 'A conversation update must never become a message send time');
  assert.equal(index.conversation('message-one'), null);
  for (const id of ['conversation', 'conversation-alpha-extra', 'alpha', null, '', {}, 'unknown-message']) {
    assert.equal(index.conversation(id), null);
    assert.equal(index.message(id), null);
  }
});

test('fragmented literal chunks share one pool without running their scripts', () => {
  const frames = hydration().join('');
  const split = frames.indexOf('Synthetic alpha') + 5;
  const scripts = [script(enqueue(frames.slice(0, split))), script(enqueue(frames.slice(split)))];
  const index = load().createTimestampIndex(documentWith(scripts));
  assert.equal(iso(index.conversation('conversation-alpha')), UPDATED);
  assert.equal(iso(index.message('message-one')), SENT);
  assert.equal(globalThis.__metadataExecuted, undefined);
});

test('structured metadata recognizes message records but not nearby content, arbitrary account dates or conversation-only times', () => {
  const data = {
    conversation: { id: 'summary-only', title: 'Synthetic history', created_at: CREATED, updated_at: UPDATED, mapping: null },
    mapping: {
      a: { message: { id: 'message-without-author', createdAt: SENT } },
      b: { message: { id: 'message-with-update-only', updated_at: UPDATED } },
      c: { id: 'message-with-role', author: { role: 'user' }, create_time: Date.parse(SENT) / 1000 },
    },
    account: { id: 'account-date', created_at: CREATED },
    content: { id: 'quoted-date', text: '2026-12-06T18:47:00.000Z', create_time: UPDATED },
    wrongRole: { id: 'configuration-role', author: { role: 'configuration' }, create_time: UPDATED },
  };
  const index = load().createTimestampIndex(documentWith([script(JSON.stringify(data), 'application/json')]));
  assert.equal(iso(index.conversation('summary-only')), UPDATED);
  assert.equal(iso(index.message('message-without-author')), SENT);
  assert.equal(iso(index.message('message-with-role')), SENT);
  for (const id of ['summary-only', 'message-with-update-only', 'account-date', 'quoted-date', 'configuration-role']) {
    assert.equal(index.message(id), null);
  }
  assert.equal(index.message('newly-displayed-message'), null, 'An unavailable original timestamp stays unavailable');
});

test('refresh caches unchanged scripts, detects equal-length corrections and returns isolated Date objects', () => {
  const scripts = [script(JSON.stringify({ id: 'chat', title: 'Example', create_time: CREATED, update_time: UPDATED }), 'application/json')];
  const index = load().createTimestampIndex(documentWith(scripts));
  assert.equal(index.refresh(), false);
  const returned = index.conversation('chat');
  returned.setTime(0);
  assert.equal(iso(index.conversation('chat')), UPDATED);
  const corrected = '2026-12-06T18:48:00.000Z';
  scripts[0].textContent = scripts[0].textContent.replace(UPDATED, corrected);
  assert.equal(index.refresh(), true);
  assert.equal(iso(index.conversation('chat')), corrected);
  assert.equal(index.refresh(), false);
  scripts.push(script(JSON.stringify({ message: { id: 'late-message', create_time: SENT } }), 'application/json'));
  assert.equal(index.refresh(), true);
  assert.equal(iso(index.message('late-message')), SENT);
  scripts.pop();
  assert.equal(index.refresh(), true);
  assert.equal(iso(index.message('late-message')), SENT, 'Already received original metadata survives removal of a hydration script');
});

test('a newer head source overrides an older body pool even when its correction moves the original time earlier', () => {
  const scripts = hydration().map(value => script(enqueue(value)));
  const index = load().createTimestampIndex(documentWith(scripts));
  assert.equal(iso(index.conversation('conversation-alpha')), UPDATED);
  const changed = '2026-12-06T18:48:00.000Z';
  const earlierCorrection = '2026-12-06T18:40:00.000Z';
  const head = script(JSON.stringify({ id: 'conversation-alpha', title: 'Corrected synthetic metadata', create_time: CREATED, update_time: changed }), 'application/json');
  scripts.unshift(head);
  assert.equal(index.refresh(), true);
  assert.equal(iso(index.conversation('conversation-alpha')), changed);
  const length = head.textContent.length;
  head.textContent = head.textContent.replace(changed, earlierCorrection);
  assert.equal(head.textContent.length, length);
  assert.equal(index.refresh(), true);
  assert.equal(iso(index.conversation('conversation-alpha')), earlierCorrection);
  assert.equal(iso(index.message('message-one')), SENT, 'The deferred body frames still resolve in their original dependency order');
  scripts.push(script(JSON.stringify({ message: { id: 'another-message', create_time: SENT } }), 'application/json'));
  assert.equal(index.refresh(), true);
  assert.equal(iso(index.conversation('conversation-alpha')), earlierCorrection, 'An unrelated source cannot promote stale records in an unchanged pool');
  assert.equal(index.refresh(), false);
});

test('the stream extractor rejects expressions, surrounding code and malformed frames without executing them', () => {
  const valid = hydration().map(enqueue).join('');
  let executed = 0;
  const invalid = [
    `globalThis.__metadataTrap(); ${valid}`,
    `${valid} globalThis.__metadataTrap();`,
    'window.__reactRouterContext.streamController.enqueue(globalThis.__metadataTrap());',
    "window.__reactRouterContext.streamController.enqueue('[1,2,3]');",
    enqueue('P999:[{"_2":3},"id","fake","2026-12-06T18:47:00.000Z"]\n'),
    enqueue('[malformed-json]\n'),
  ];
  for (const text of invalid) {
    const index = load({ __metadataTrap: () => { executed++; } }).createTimestampIndex(documentWith([script(text)]));
    assert.equal(index.conversation('conversation-alpha'), null);
    assert.equal(index.message('message-one'), null);
  }
  assert.equal(executed, 0);
  const external = script(valid);
  external.getAttribute = name => name === 'src' ? 'https://example.invalid/app.js' : '';
  assert.equal(load().createTimestampIndex(documentWith([external])).conversation('conversation-alpha'), null);
});

test('malformed references, cycles, oversized inputs and prototype keys fail safely', () => {
  const badPool = [
    { _1: 2, _3: 4, _5: 6, _7: 0, _9: 1000000, _12: 0, _13: 'constructor' }, 'id', 'cyclic-data', 'title', 'Synthetic', 'create_time', CREATED,
    '__proto__', { _11: 0 }, 'mapping', -5, 'constructor', 'cycle', 'invalid-reference',
  ];
  const deeplyNested = `${'{"nested":'.repeat(70)}{"message":{"id":"too-deep","create_time":"${SENT}"}}${'}'.repeat(70)}`;
  const scripts = [
    script(enqueue(`${JSON.stringify(badPool)}\n`)),
    script(deeplyNested, 'application/json'),
    script(`{"padding":"${'x'.repeat(2_000_001)}","message":{"id":"too-large","create_time":"${SENT}"}}`, 'application/json'),
    script(`{"__proto__":{"message":{"id":"prototype-message","create_time":"${SENT}"}}}`, 'application/json'),
  ];
  const index = load().createTimestampIndex(documentWith(scripts));
  assert.equal(index.message('too-deep'), null);
  assert.equal(index.message('too-large'), null);
  assert.equal(index.message('prototype-message'), null);
  assert.equal(Object.prototype.id, undefined);
  assert.equal(Object.prototype.create_time, undefined);
  assert.equal(index.refresh(), false);
  scripts.unshift(script(JSON.stringify({ id: 'cyclic-data', title: 'Corrected metadata', create_time: CREATED, update_time: UPDATED }), 'application/json'));
  assert.equal(index.refresh(), true);
  assert.equal(iso(index.conversation('cyclic-data')), UPDATED, 'An invalid reference cannot poison revision ordering');
});

test('every loaded chat gets a unique stable photo slot or overflow identity through repeated and reordered scans', () => {
  const { createAvatarAssignments } = load();
  const assignments = createAvatarAssignments();
  const keys = Array.from({ length: 120 }, (_, index) => `/c/synthetic-${index}`);
  const initial = keys.map(key => assignments.assign(key));
  assert.equal(new Set(initial).size, keys.length);
  assert.deepEqual([...initial.slice(0, 16)].sort((a, b) => a - b), Array.from({ length: 16 }, (_, index) => index));
  assert.deepEqual(initial.slice(16), Array.from({ length: 104 }, (_, index) => index + 16));
  for (const key of [...keys].reverse()) assert.equal(assignments.assign(key), initial[keys.indexOf(key)]);
  const single = createAvatarAssignments(1);
  assert.equal(single.assign('one'), 0);
  assert.equal(single.assign('two'), 1);
  assert.equal(single.assign('one'), 0);
  assert.equal(single.assign('three'), 2);
});

test('invalid avatar identity or atlas sizes cannot cause an endless allocation loop', () => {
  const { createAvatarAssignments } = load();
  for (const value of [0, -1, 1.5, 257, NaN, Infinity, '16', null]) {
    assert.throws(() => createAvatarAssignments(value), { name: 'RangeError' });
  }
  const assignments = createAvatarAssignments(16);
  for (const key of ['', null, undefined, 5, {}, []]) assert.throws(() => assignments.assign(key), { name: 'TypeError' });
  assert.equal(typeof assignments.assign('__proto__'), 'number');
  assert.equal(typeof assignments.assign('constructor'), 'number');
});
