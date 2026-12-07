/* SPDX-License-Identifier: MIT */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const extension = path.join(__dirname, "..", "extension");
const source = fs.readFileSync(path.join(extension, "shared.js"), "utf8");
const readLocale = (locale) => JSON.parse(fs.readFileSync(path.join(extension, "_locales", locale, "messages.json"), "utf8"));

function loadSettings(locale = "en", browserOverride) {
  const messages = readLocale(locale);
  const browser = browserOverride === undefined
    ? { i18n: { getMessage: (key) => messages[key]?.message || "" } }
    : browserOverride;
  const context = vm.createContext({ browser });
  vm.runInContext(source, context, { filename: "shared.js" });
  return context.ChatVeilSettings;
}

// Values returned from vm have a separate Object prototype.
const plain = (value) => JSON.parse(JSON.stringify(value));

test("missing or malformed storage restores safe defaults, including tab disguise off", () => {
  const { defaults, normalize } = loadSettings();
  for (const invalid of [null, undefined, false, 0, "enabled", [], ["dark"]]) {
    assert.deepEqual(plain(normalize(invalid)), plain(defaults));
  }
  assert.equal(defaults.disguiseTab, false);
  assert.equal(defaults.nativeControls, false);
});

test("explicit false values survive; truthy strings and numbers cannot enable a setting", () => {
  const { normalize } = loadSettings();
  assert.equal(normalize({ enabled: false }).enabled, false);
  assert.equal(normalize({ disguiseTab: false }).disguiseTab, false);
  assert.equal(normalize({ nativeControls: false }).nativeControls, false);
  for (const value of ["true", "false", 1, 0, {}, []]) {
    assert.equal(normalize({ disguiseTab: value }).disguiseTab, false);
    assert.equal(normalize({ nativeControls: value }).nativeControls, false);
  }
});

test("unknown appearance and spacing options are not persisted", () => {
  const { normalize } = loadSettings();
  for (const value of ["LIGHT", "sepia", null, {}, 0]) {
    const settings = normalize({ colorScheme: value, density: value });
    assert.equal(settings.colorScheme, "system");
    assert.equal(settings.density, "comfortable");
  }
  assert.equal(normalize({ colorScheme: "dark" }).colorScheme, "dark");
  assert.equal(normalize({ colorScheme: "light" }).colorScheme, "light");
  assert.equal(normalize({ density: "compact" }).density, "compact");
});

test("contact and tab names remain single-line, bounded text", () => {
  const { normalize } = loadSettings();
  assert.equal(normalize({ contactName: "  Alex\t\n Silva\u0000 " }).contactName, "Alex Silva");
  assert.equal(normalize({ tabTitle: "  Conversas\u007f  pessoais  " }).tabTitle, "Conversas pessoais");
  assert.equal(normalize({ contactName: "x".repeat(100) }).contactName.length, 40);
  assert.equal(normalize({ tabTitle: "x".repeat(100) }).tabTitle.length, 64);
  assert.equal(Array.from(normalize({ contactName: "😀".repeat(100) }).contactName).length, 40);
  assert.equal(Array.from(normalize({ tabTitle: "😀".repeat(100) }).tabTitle).length, 64);
});

test("blank and non-string names fall back to their localized defaults", () => {
  for (const locale of ["en", "pt_BR"]) {
    const { defaults, normalize } = loadSettings(locale);
    for (const value of ["", " \t\n ", null, 123, {}, []]) {
      const normalized = normalize({ tabTitle: value, contactName: value });
      assert.equal(normalized.tabTitle, defaults.tabTitle);
      assert.equal(normalized.contactName, defaults.contactName);
    }
  }
});

test("no arbitrary page data or prototype keys escape the settings allowlist", () => {
  const { defaults, normalize } = loadSettings();
  const input = JSON.parse('{"enabled":false,"conversation":"private text","tokens":[1,2],"__proto__":{"polluted":true}}');
  const normalized = normalize(input);
  assert.deepEqual(Object.keys(normalized).sort(), Object.keys(defaults).sort());
  assert.equal(normalized.enabled, false);
  assert.equal(normalized.conversation, undefined);
  assert.equal(normalized.tokens, undefined);
  assert.equal(normalized.polluted, undefined);
  assert.equal(Object.prototype.polluted, undefined);
});

test("normalization does not mutate saved inputs or shared defaults", () => {
  const settings = loadSettings();
  const original = { contactName: "  Alex  ", enabled: false };
  const copy = { ...original };
  const result = settings.normalize(original);
  assert.deepEqual(original, copy);
  assert.notEqual(result, original);
  result.enabled = true;
  assert.equal(original.enabled, false);
  assert(Object.isFrozen(settings));
  assert(Object.isFrozen(settings.defaults));
});

test("Portuguese and English defaults are supplied by the browser locale", () => {
  const en = loadSettings("en").defaults;
  const pt = loadSettings("pt_BR").defaults;
  assert.equal(en.contactName, "Assistant");
  assert.equal(en.tabTitle, "Conversations");
  assert.equal(pt.contactName, "Assistente");
  assert.equal(pt.tabTitle, "Conversas");
});

test("unavailable localization cannot prevent loading the settings module", () => {
  for (const browser of [null, {}, { i18n: { getMessage() { throw new Error("unavailable"); } } }]) {
    const { normalize } = loadSettings("en", browser);
    assert.equal(normalize({}).contactName, "Assistente");
    assert.equal(normalize({}).tabTitle, "Conversas");
  }
});

test("every popup string exists in both shipped locales", () => {
  const en = readLocale("en");
  const pt = readLocale("pt_BR");
  assert.deepEqual(Object.keys(en).sort(), Object.keys(pt).sort());
  const html = fs.readFileSync(path.join(extension, "popup", "popup.html"), "utf8");
  for (const [, key] of html.matchAll(/data-i18n="([^"]+)"/gu)) {
    assert(en[key]?.message, `Missing English string: ${key}`);
    assert(pt[key]?.message, `Missing Portuguese string: ${key}`);
  }
});
