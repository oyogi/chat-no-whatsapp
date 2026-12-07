/* SPDX-License-Identifier: MIT */
const {test} = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const root = path.join(__dirname, "..");
const ext = path.join(root, "extension");
const manifest = JSON.parse(fs.readFileSync(path.join(ext, "manifest.json")));

test("permissions stay limited to preferences and the one requested site", () => {
  assert.equal(manifest.browser_specific_settings.gecko.id, "chat-no-whatsapp@oyogi");
  assert.deepEqual(manifest.permissions, ["storage"]);
  assert.equal(manifest.host_permissions, undefined);
  assert.equal(manifest.optional_permissions, undefined);
  assert.deepEqual(manifest.content_scripts[0].matches, ["https://chatgpt.com/*"]);
  assert.equal(manifest.content_scripts[0].all_frames, false);
  assert.deepEqual(manifest.browser_specific_settings.gecko.data_collection_permissions.required, ["none"]);
  assert.equal(manifest.browser_specific_settings.gecko.strict_min_version, "140.0");
  assert.match(manifest.content_security_policy.extension_pages, /connect-src 'none'/);
});

test("all manifest entrypoints and icons are packaged local files", () => {
  const entries = [...manifest.background.scripts, ...manifest.content_scripts.flatMap((s) => [...s.js, ...s.css]), manifest.action.default_popup, ...Object.values(manifest.icons), ...manifest.web_accessible_resources.flatMap((r) => r.resources)];
  for (const entry of entries) {
    assert.ok(!entry.includes("..") && !entry.includes(":"), entry);
    assert.ok(fs.statSync(path.join(ext, entry)).isFile(), entry);
  }
  const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json")));
  assert.equal(pkg.version, manifest.version);
  for (const size of [16, 32, 48, 96, 128]) {
    const icon = manifest.icons[size];
    const file = fs.readFileSync(path.join(ext, icon));
    if (icon.endsWith(".svg")) {
      assert.match(file.toString("utf8"), /<svg[^>]*xmlns="http:\/\/www\.w3\.org\/2000\/svg"[^>]*viewBox="0 0 128 128"/);
    } else {
      assert.equal(file.subarray(1, 4).toString(), "PNG");
      assert.equal(file.readUInt32BE(16), size);
      assert.equal(file.readUInt32BE(20), size);
    }
  }
});

test("extension source is readable, parseable, and limits network reads to ChatGPT timestamps", () => {
  const scripts = ["shared.js", "icons.js", "metadata.js", "content.js", "background.js", "popup/popup.js"];
  for (const entry of scripts) {
    const code = fs.readFileSync(path.join(ext, entry), "utf8");
    assert.doesNotThrow(() => new vm.Script(code, {filename: entry}));
    assert.doesNotMatch(code, /\b(?:XMLHttpRequest|WebSocket|sendBeacon|eval)\s*\(/, entry);
    if (entry !== "content.js") assert.doesNotMatch(code, /\bfetch\s*\(/, entry);
    else {
      assert.match(code, /fetch\(path, \{method: "GET", credentials: "include"/);
      assert.match(code, /fetch\("\/api\/auth\/session", \{method: "GET", credentials: "include"/);
      assert.match(code, /\/backend-api\/conversations\/\$\{encodeURIComponent\(route\)\}/);
      assert.match(code, /\/backend-api\/conversation\/\$\{encodeURIComponent\(route\)\}/);
    }
    assert.doesNotMatch(code, /(?:innerHTML|outerHTML)\s*=|insertAdjacentHTML|new\s+Function\s*\(/, entry);
    assert.doesNotMatch(code, /document\.cookie|localStorage|sessionStorage|indexedDB/, entry);
  }
});

test("the supplied wallpaper is inert and appearance assets are loaded locally", () => {
  const wallpaper = fs.readFileSync(path.join(ext, "assets/wallpaper.svg"), "utf8");
  assert.doesNotMatch(wallpaper, /<(?:script|foreignObject|image|iframe)\b|\b(?:on\w+|href|xlink:href)\s*=/i);
  const css = fs.readFileSync(path.join(ext, "theme.css"), "utf8");
  assert.doesNotMatch(css, /url\(\s*["']?https?:/i);
  assert.ok(fs.existsSync(path.join(root, "THIRD_PARTY_NOTICES.md")));
});

test("rapid shortcut commands preserve toggle ordering without storing page data", async () => {
  const context = vm.createContext({});
  let listener;
  let stored = {};
  let writes = 0;
  context.browser = {
    runtime: {id: "chatveil@test", onMessage: {addListener() {}}},
    commands: {onCommand: {addListener(fn) {listener = fn;}}},
    storage: {local: {
      async get() {await new Promise((r) => setImmediate(r)); return structuredClone(stored);},
      async set(next) {stored = structuredClone(next); writes++;}
    }}
  };
  vm.runInContext(fs.readFileSync(path.join(ext, "shared.js"), "utf8"), context);
  vm.runInContext(fs.readFileSync(path.join(ext, "background.js"), "utf8"), context);
  listener("unrelated-command");
  listener("toggle-theme");
  listener("toggle-theme");
  listener("toggle-theme");
  for (let i = 0; i < 20 && writes < 3; i++) await new Promise((r) => setImmediate(r));
  assert.equal(writes, 3);
  assert.equal(stored.chatveilSettings.enabled, false);
  assert.deepEqual(Object.keys(stored), ["chatveilSettings"]);
});
