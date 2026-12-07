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
      d: { id: 'message-with-flat-role', author: {}, role: 'assistant', create_time: SENT },
    },
    account: { id: 'account-date', created_at: CREATED },
    content: { id: 'quoted-date', text: '2026-12-06T18:47:00.000Z', create_time: UPDATED },
    wrongRole: { id: 'configuration-role', author: { role: 'configuration' }, create_time: UPDATED },
  };
  const index = load().createTimestampIndex(documentWith([script(JSON.stringify(data), 'application/json')]));
  assert.equal(iso(index.conversation('summary-only')), UPDATED);
  assert.equal(iso(index.message('message-without-author')), SENT);
  assert.equal(iso(index.message('message-with-role')), SENT);
  assert.equal(iso(index.message('message-with-flat-role')), SENT);
  for (const id of ['summary-only', 'message-with-update-only', 'account-date', 'quoted-date', 'configuration-role']) {
    assert.equal(index.message(id), null);
  }
  assert.equal(index.message('newly-displayed-message'), null, 'An unavailable original timestamp stays unavailable');
});

test('hydrated message times retain their author and permit only an explicit untyped fallback', () => {
  const scripts = hydration().map(value => script(enqueue(value)));
  scripts.push(script(JSON.stringify({ mapping: {
    user: { message: { id: 'user-message', author: { role: 'user' }, create_time: CREATED } },
    tool: { message: { id: 'tool-message', role: 'tool', create_time: UPDATED } },
    unknown: { message: { id: 'unknown-role', role: 'configuration', create_time: UPDATED } },
    malformed: { message: { id: 'malformed-role', author: { role: {} }, create_time: UPDATED } },
  } }), 'application/json'));
  const index = load().createTimestampIndex(documentWith(scripts));
  assert.equal(iso(index.message('message-one', { role: 'assistant' })), SENT);
  assert.equal(index.message('message-one', { role: 'user', allowUntyped: true }), null);
  assert.equal(iso(index.message('user-message', { role: 'user' })), CREATED);
  assert.equal(index.message('user-message', { role: 'assistant', allowUntyped: true }), null);
  assert.equal(index.message('tool-message', { role: 'assistant', allowUntyped: true }), null);
  assert.equal(iso(index.message('tool-message', { role: 'tool' })), UPDATED);
  assert.equal(index.message('message-two', { role: 'assistant' }), null);
  assert.equal(iso(index.message('message-two', { role: 'assistant', allowUntyped: true })), CREATED);
  assert.equal(iso(index.message('message-two')), CREATED, 'The existing exact-ID API remains supported');
  for (const id of ['unknown-role', 'malformed-role']) {
    assert.equal(index.message(id, { role: 'assistant', allowUntyped: true }), null, 'An explicit incompatible author is not an untyped message');
  }
  assert.equal(index.message('message-one', { role: 'configuration' }), null);
  assert.equal(index.message('message-one', null), null);
  const returned = index.message('message-one', { role: 'assistant' });
  returned.setTime(0);
  assert.equal(iso(index.message('message-one', { role: 'assistant' })), SENT);
});

test('timestamp-only corrections keep a known message role while an explicit author correction replaces it', () => {
  const original = script(JSON.stringify({ message: { id: 'corrected-message', author: { role: 'assistant' }, create_time: SENT } }), 'application/json');
  const scripts = [original];
  const index = load().createTimestampIndex(documentWith(scripts));
  const correction = script(JSON.stringify({ message: { id: 'corrected-message', create_time: CREATED } }), 'application/json');
  scripts.unshift(correction);
  assert.equal(index.refresh(), true);
  assert.equal(iso(index.message('corrected-message', { role: 'assistant' })), CREATED);
  assert.equal(index.message('corrected-message', { role: 'user', allowUntyped: true }), null);
  correction.textContent = JSON.stringify({ message: { id: 'corrected-message', role: 'user', create_time: UPDATED } });
  assert.equal(index.refresh(), true);
  assert.equal(index.message('corrected-message', { role: 'assistant', allowUntyped: true }), null);
  assert.equal(iso(index.message('corrected-message', { role: 'user' })), UPDATED);
  scripts.push(script(JSON.stringify({ message: { id: 'unrelated-message', create_time: CREATED } }), 'application/json'));
  assert.equal(index.refresh(), true);
  assert.equal(iso(index.message('corrected-message', { role: 'user' })), UPDATED, 'Reprocessing a stale source cannot change the corrected author');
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

function messageHost(props) {
  const boundary = { nodeType: 1, parentElement: null };
  boundary.closest = () => boundary;
  const parent = { nodeType: 1, parentElement: boundary, closest: () => boundary };
  const node = { nodeType: 1, parentElement: parent, closest: () => boundary };
  if (props) node.__reactProps$fixture = props;
  return { node, parent, boundary };
}

test('passive message props expose only their exact original identity, role and creation time', () => {
  const index = load().createTimestampIndex(documentWith([]));
  const message = { id: 'native-message', author: { role: 'assistant' }, create_time: SENT, update_time: UPDATED };
  const props = { message };
  const { node } = messageHost(props);
  const query = { ids: ['native-message'], role: 'assistant' };
  assert.equal(iso(index.messageAt(node, query)), SENT);
  assert.equal(index.messageAt(node, { ids: ['native-message-extra'], role: 'assistant' }), null);
  assert.equal(index.messageAt(node, { ids: ['native-message'], role: 'user' }), null);
  assert.equal(index.messageAt(node, { ids: [], role: 'assistant' }), null);
  assert.equal(index.messageAt(node, {}), null);
  assert.equal(index.messageAt(null, query), null);
  message.create_time = CREATED;
  assert.equal(iso(index.messageAt(node, query)), CREATED, 'A changed native record is read without a stale positive cache');
  assert.equal(index.message('native-message'), null, 'Passive props are not copied into a session-wide history store');
  assert.equal(node.__reactProps$fixture, props);
  assert.equal(props.message, message);
  delete message.create_time;
  assert.equal(index.messageAt(node, query), null, 'A response update is not its send time');
  Object.assign(message, { id: 'internal-message-key', message_id: 'native-message', created_at: SENT });
  assert.equal(iso(index.messageAt(node, query)), SENT);
});

test('bounded Fiber props use explicit message roles and stop before a shared turn or React root', () => {
  const index = load().createTimestampIndex(documentWith([]));
  const { node, boundary } = messageHost({ children: 'Synthetic visible text' });
  const outside = { tag: 3, memoizedProps: { message: { id: 'outside-root', author: { role: 'assistant' }, create_time: UPDATED } } };
  const turn = { tag: 5, stateNode: boundary, memoizedProps: { message: { id: 'outside-turn', author: { role: 'assistant' }, create_time: UPDATED } }, return: outside };
  const component = { tag: 0, memoizedProps: {
    acceptedPrompt: { id: 'user-prompt', createdAt: CREATED },
    assistantResponse: { id: 'assistant-answer', created_at: SENT },
  }, return: turn };
  node.__reactFiber$fixture = { tag: 5, stateNode: node, memoizedProps: node.__reactProps$fixture, return: component };
  assert.equal(iso(index.messageAt(node, { ids: ['user-prompt'], role: 'user' })), CREATED);
  assert.equal(index.messageAt(node, { ids: ['user-prompt'], role: 'assistant' }), null);
  assert.equal(iso(index.messageAt(node, { ids: ['user-prompt', 'assistant-answer'], role: 'assistant' })), SENT);
  for (const id of ['outside-root', 'outside-turn']) assert.equal(index.messageAt(node, { ids: [id], role: 'assistant' }), null);
  component.memoizedProps.assistantResponse.author = { role: 'user' };
  assert.equal(index.messageAt(node, { ids: ['assistant-answer'], role: 'assistant' }), null, 'An explicit conflicting author overrides an inferred field role');
  component.return = outside;
  assert.equal(index.messageAt(node, { ids: ['outside-root'], role: 'assistant' }), null);
});

test('passive props reject multiple compatible message identities but deduplicate aliases of one ID', () => {
  const index = load().createTimestampIndex(documentWith([]));
  const first = { id: 'first-answer', role: 'assistant', create_time: SENT };
  const second = { id: 'second-answer', role: 'assistant', create_time: UPDATED };
  const { node, parent } = messageHost({ messages: [first, second] });
  const query = { ids: ['first-answer', 'second-answer'], role: 'assistant' };
  assert.equal(index.messageAt(node, query), null, 'Array order cannot select an original time for ambiguous IDs');
  node.__reactProps$fixture.messages.reverse();
  assert.equal(index.messageAt(node, query), null);
  parent.__reactProps$fixture = { message: first };
  assert.equal(index.messageAt(node, query), null, 'A less specific source must not override an ambiguous local source');
  node.__reactProps$fixture.messages = [first, first, { ...first }];
  assert.equal(iso(index.messageAt(node, query)), SENT, 'Repeated references and records with the same exact ID remain one candidate');
  node.__reactProps$fixture.messages.push({ ...second, role: 'user' });
  assert.equal(iso(index.messageAt(node, query)), SENT, 'A different author is not another compatible candidate');
});

test('an exact local props identity takes priority over broader ancestor Fiber metadata', () => {
  const index = load().createTimestampIndex(documentWith([]));
  const first = { id: 'local-answer', author: { role: 'assistant' }, create_time: SENT };
  const second = { id: 'other-answer', author: { role: 'assistant' }, create_time: UPDATED };
  const { node } = messageHost();
  // Attach the Fiber first to reproduce React expando insertion order.
  node.__reactFiber$fixture = { tag: 5, stateNode: node, memoizedProps: {}, return: {
    tag: 0, memoizedProps: { messages: [first, second] },
  } };
  node.__reactProps$fixture = { message: first };
  const query = { ids: ['local-answer', 'other-answer'], role: 'assistant' };
  assert.equal(iso(index.messageAt(node, query)), SENT);
  delete node.__reactProps$fixture;
  assert.equal(index.messageAt(node, query), null, 'The broader source alone does not identify the current bubble');
});

test('passive native metadata never invokes page getters, functions or state stores', () => {
  const index = load().createTimestampIndex(documentWith([]));
  let calls = 0;
  const record = { id: 'guarded-message', author: { role: 'assistant' } };
  Object.defineProperty(record, 'create_time', { get: () => { calls++; return SENT; } });
  const props = { message: record, render: () => { calls++; } };
  Object.defineProperty(props, 'children', { get: () => { calls++; return { message: { ...record, created_at: SENT } }; } });
  const { node } = messageHost(props);
  Object.defineProperty(node, 'wrappedJSObject', { get: () => { calls++; return node; } });
  Object.defineProperty(node, '__reactProps$getter', { get: () => { calls++; return props; } });
  const fiber = { tag: 0, memoizedProps: props };
  for (const name of ['return', 'memoizedState', 'updateQueue', 'context', 'dependencies']) {
    Object.defineProperty(fiber, name, { get: () => { calls++; return { message: record }; } });
  }
  node.__reactFiber$fixture = fiber;
  assert.equal(index.messageAt(node, { ids: ['guarded-message'], role: 'assistant' }), null);
  assert.equal(calls, 0);
  const revoked = Proxy.revocable({}, {});
  revoked.revoke();
  props.message = revoked.proxy;
  assert.equal(index.messageAt(node, { ids: ['guarded-message'], role: 'assistant' }), null);
  props.message = new Proxy({}, { getOwnPropertyDescriptor() { throw new Error('Blocked page descriptor'); } });
  assert.equal(index.messageAt(node, { ids: ['guarded-message'], role: 'assistant' }), null);
  assert.equal(calls, 0);
});

test('passive lookups bound recursion and ignore global or unrelated app records', () => {
  const index = load().createTimestampIndex(documentWith([]));
  const record = { id: 'bounded-message', role: 'assistant', create_time: SENT };
  const props = { authentication: { message: record }, memoizedState: { message: record } };
  const { node } = messageHost(props);
  const query = { ids: ['bounded-message'], role: 'assistant' };
  assert.equal(index.messageAt(node, query), null);
  props.children = props;
  assert.equal(index.messageAt(node, query), null);
  let nested = record;
  for (let depth = 0; depth < 8; depth++) nested = { props: nested };
  props.children = nested;
  assert.equal(index.messageAt(node, query), null);
  props.messages = Array.from({ length: 500 }, (_, number) => ({ id: `unrelated-${number}`, role: 'assistant', create_time: CREATED }));
  props.messages[100] = record;
  assert.equal(index.messageAt(node, query), null);
  props.messages[0] = record;
  assert.equal(iso(index.messageAt(node, query)), SENT);
});

test('the supplied Work wrapper depths stay searchable without crossing the outer turn', () => {
  const index = load().createTimestampIndex(documentWith([]));
  for (const [role, distance] of [['user', 10], ['assistant', 7]]) {
    const boundary = { nodeType: 1, parentElement: null };
    boundary.closest = () => boundary;
    const hosts = Array.from({ length: distance }, () => ({ nodeType: 1, closest: () => boundary }));
    for (let position = 0; position < hosts.length; position++) hosts[position].parentElement = hosts[position + 1] || boundary;
    const original = { id: `deep-${role}`, author: { role }, create_time: SENT };
    let fiber = { tag: 5, stateNode: boundary, memoizedProps: {
      message: { id: 'outside-the-turn', author: { role }, create_time: UPDATED },
    } };
    for (let position = hosts.length - 1; position >= 0; position--) {
      const component = { tag: 0, memoizedProps: position === hosts.length - 1 ? { message: original } : {}, return: fiber };
      fiber = { tag: 5, stateNode: hosts[position], memoizedProps: {}, return: { tag: 0, memoizedProps: {}, return: component } };
    }
    hosts[0].__reactFiber$deepFixture = fiber;
    assert.equal(iso(index.messageAt(hosts[0], { ids: [`deep-${role}`], role })), SENT);
    assert.equal(index.messageAt(hosts[0], { ids: ['outside-the-turn'], role }), null);
  }
});

test('an untyped alias cannot suppress the same record reached with an explicit message role', () => {
  const index = load().createTimestampIndex(documentWith([]));
  const record = { id: 'shared-prompt', createdAt: CREATED };
  const { node, parent } = messageHost({ message: record });
  parent.__reactProps$fixture = { acceptedPrompt: record };
  assert.equal(iso(index.messageAt(node, { ids: ['shared-prompt'], role: 'user' })), CREATED);
  assert.equal(index.messageAt(node, { ids: ['shared-prompt'], role: 'assistant' }), null);
  record.author = { role: 'assistant' };
  assert.equal(index.messageAt(node, { ids: ['shared-prompt'], role: 'user' }), null);
});

test('sidebar dates follow local civil days, locale labels and the reference week/date categories', () => {
  const { createSidebarDateFormatter } = load();
  const format = createSidebarDateFormatter({ locale: 'pt-BR', timeZone: 'America/Sao_Paulo' });
  const now = new Date('2026-12-07T02:30:00.000Z'); // Still December 6 locally.
  assert.equal(format(new Date('2026-12-07T01:05:00.000Z'), now), '22:05');
  assert.equal(format('2026-12-06T02:50:00.000Z', now), 'Ontem');
  assert.equal(format('2026-12-04T15:00:00.000Z', now), 'sexta-feira');
  assert.equal(format('2026-11-30T15:00:00.000Z', now), 'segunda-feira');
  assert.equal(format('2026-11-29T15:00:00.000Z', now), '29/11/2026');
  assert.equal(format('2026-12-08T15:00:00.000Z', now), '08/12/2026');
  assert.equal(format('2025-12-31T20:00:00.000Z', '2026-01-01T04:00:00.000Z'), 'Ontem');
  assert.equal(format(new Date(NaN), now), '');
  assert.equal(format(null, now), '');
  assert.equal(format(CREATED, new Date(NaN)), '');
  const english = createSidebarDateFormatter({ locale: 'en-US', timeZone: 'America/Sao_Paulo' });
  assert.equal(english('2026-12-06T02:50:00.000Z', now), 'Yesterday');
  assert.equal(english('2026-12-04T15:00:00.000Z', now), 'Friday');
  const custom = createSidebarDateFormatter({ locale: 'pt-BR', timeZone: 'UTC', yesterdayLabel: 'ONTEM' });
  assert.equal(custom('2026-12-06T15:00:00.000Z', '2026-12-07T15:00:00.000Z'), 'ONTEM');
});

test('sidebar yesterday and weekday labels survive short and long daylight-saving days', () => {
  const format = load().createSidebarDateFormatter({ locale: 'en-US', timeZone: 'America/New_York' });
  // Spring-forward: these are distinct civil days despite less than 24h.
  const springNow = '2026-03-09T04:30:00.000Z';
  assert.equal(format('2026-03-08T05:15:00.000Z', springNow), 'Yesterday');
  assert.equal(format('2026-03-08T04:50:00.000Z', springNow), 'Saturday');
  // Fall-back: yesterday started over 25h earlier, with a repeated 01:30.
  const autumnNow = '2026-11-02T05:30:00.000Z';
  assert.equal(format('2026-11-01T04:15:00.000Z', autumnNow), 'Yesterday');
  assert.equal(format('2026-11-01T05:30:00.000Z', '2026-11-01T20:00:00.000Z'), '01:30');
  assert.equal(format('2026-11-01T06:30:00.000Z', '2026-11-01T20:00:00.000Z'), '01:30');
});


test('read-only conversation pages add exact author-associated times without inventing missing dates', () => {
  const index = load().createTimestampIndex(documentWith([]));
  const first = 'b9d33108-c090-4317-a901-ac7bb40ad09a';
  const second = 'd43355e1-5bd2-40bf-a022-17cf909d1c6f';
  assert.equal(index.ingestConversation(first, {messages: [
    {id: 'p1', author: {role: 'user'}, create_time: 1700000000, content: {parts: ['Ignore this text']}},
    {id: 'a1', author: {role: 'assistant'}, create_time: 1700000100},
    {id: 'tool1', author: {role: 'tool'}, create_time: 1700000300},
    {id: 'missing', author: {role: 'assistant'}},
  ]}), 2);
  assert.equal(iso(index.message('p1', {role: 'user'})), '2023-11-14T22:13:20.000Z');
  assert.equal(iso(index.message('a1', {role: 'assistant'})), '2023-11-14T22:15:00.000Z');
  assert.equal(index.message('p1', {role: 'assistant'}), null);
  assert.equal(index.message('tool1', {role: 'tool'}), null);
  index.ingestConversation(first, {messages: [{id: 'a1', author: {role: 'assistant'}, create_time: 1700000500}]});
  assert.equal(index.message('a1', {role: 'assistant'}), null, 'conflicting IDs must remain undated');
  assert.equal(index.ingestConversation(second, {mapping: {node: {message: {id: 'p2', author: {role: 'user'}, create_time: 1720000000}}}}), 1);
  assert.equal(index.message('p1', {role: 'user'}), null, 'previous conversation data is not retained');
  assert.equal(iso(index.message('p2', {role: 'user'})), '2024-07-03T09:46:40.000Z');
  assert.equal(index.ingestConversation('../invalid', {messages: []}), 0);
});
