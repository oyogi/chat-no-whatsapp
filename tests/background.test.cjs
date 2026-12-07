/* SPDX-License-Identifier: MIT */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const extension = path.join(__dirname, "..", "extension");
const tick = () => new Promise((resolve) => setImmediate(resolve));

function backend({ failWrites = 0 } = {}) {
  const state = { values: {}, writes: 0, failWrites };
  let messageListener;
  let commandListener;
  const context = vm.createContext({
    browser: {
      runtime: { id: "chatveil@test", onMessage: { addListener(listener) { messageListener = listener; } } },
      commands: { onCommand: { addListener(listener) { commandListener = listener; } } },
      storage: { local: {
        async get() { await tick(); return structuredClone(state.values); },
        async set(values) {
          await tick();
          if (state.failWrites > 0) { state.failWrites -= 1; throw new Error("Storage unavailable"); }
          state.values = structuredClone(values);
          state.writes += 1;
        },
      } },
    },
  });
  for (const filename of ["shared.js", "background.js"]) {
    vm.runInContext(fs.readFileSync(path.join(extension, filename), "utf8"), context, { filename });
  }
  return {
    state,
    defaults: context.ChatVeilSettings.defaults,
    message: (message, sender = { id: "chatveil@test" }) => messageListener(message, sender),
    update: (patch) => messageListener({ type: "chatveil:update-settings", patch }, { id: "chatveil@test" }),
    command: (name) => commandListener(name),
  };
}

test("concurrent popup, content, and shortcut updates share one queue and preserve disjoint fields", async () => {
  const app = backend();
  const outcomes = await Promise.all([
    app.update({ contactName: "Project team" }),
    app.command("toggle-theme"),
    app.update({ colorScheme: "dark" }),
    app.update({ nativeControls: true }),
  ]);
  assert(outcomes.every((result) => result.ok));
  assert.equal(app.state.writes, 4);
  assert.equal(app.state.values.chatveilSettings.contactName, "Project team");
  assert.equal(app.state.values.chatveilSettings.enabled, false);
  assert.equal(app.state.values.chatveilSettings.colorScheme, "dark");
  assert.equal(app.state.values.chatveilSettings.nativeControls, true);
});

test("only internal messages of the expected type can mutate preferences", async () => {
  const app = backend();
  const valid = { type: "chatveil:update-settings", patch: { enabled: false } };
  assert.equal(app.message(valid, {}), undefined);
  assert.equal(app.message(valid, { id: "another-extension@test" }), undefined);
  assert.equal(app.message({ ...valid, type: "unrelated" }), undefined);
  assert.equal(app.command("unrelated"), undefined);
  const invalid = await app.message({ type: valid.type, patch: ["invalid"] });
  assert.equal(invalid.ok, false);
  assert.equal(app.state.writes, 0);
});

test("the central writer normalizes settings and never stores arbitrary page data", async () => {
  const app = backend();
  const patch = JSON.parse('{"enabled":false,"contactName":"  Alex\\n Silva  ","tabTitle":{"secret":"not text"},"conversation":"private text","token":"secret","__proto__":{"polluted":true}}');
  const result = await app.update(patch);
  assert.equal(result.ok, true);
  assert.deepEqual(Object.keys(app.state.values), ["chatveilSettings"]);
  assert.deepEqual(Object.keys(app.state.values.chatveilSettings).sort(), Object.keys(app.defaults).sort());
  assert.equal(app.state.values.chatveilSettings.contactName, "Alex Silva");
  assert.equal(app.state.values.chatveilSettings.tabTitle, app.defaults.tabTitle);
  assert.equal(app.state.values.chatveilSettings.conversation, undefined);
  assert.equal(app.state.values.chatveilSettings.token, undefined);
  assert.equal(Object.prototype.polluted, undefined);
});

test("a storage failure reports failure without poisoning subsequent mutations", async () => {
  const app = backend({ failWrites: 1 });
  const failed = app.update({ contactName: "Alex" });
  const following = app.update({ colorScheme: "dark" });
  assert.equal((await failed).ok, false);
  assert.equal((await following).ok, true);
  assert.equal((await app.update({ contactName: "Alex" })).ok, true);
  assert.equal(app.state.values.chatveilSettings.contactName, "Alex");
  assert.equal(app.state.values.chatveilSettings.colorScheme, "dark");
});

test("an accepted edit finishes without its caller waiting for the response", async () => {
  const app = backend();
  void app.update({ contactName: "Messages", nativeControls: true });
  assert.equal(app.state.writes, 0, "Storage is asynchronous");
  for (let i = 0; i < 20 && !app.state.writes; i += 1) await tick();
  assert.equal(app.state.writes, 1);
  assert.equal(app.state.values.chatveilSettings.contactName, "Messages");
  assert.equal(app.state.values.chatveilSettings.nativeControls, true);
});
