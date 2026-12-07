/* SPDX-License-Identifier: MIT */
const { test, expect } = require("@playwright/test");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const extension = path.join(__dirname, "..", "extension");
const popupURL = pathToFileURL(path.join(extension, "popup", "popup.html")).href;

async function openPopup(page, { locale = "en", failReads = 0 } = {}) {
  const messages = JSON.parse(fs.readFileSync(path.join(extension, "_locales", locale, "messages.json"), "utf8"));
  await page.addInitScript(({ messages, locale, failReads }) => {
    const listeners = [];
    const state = { values: {}, failReads, failWrites: 0, writes: 0, messages: [] };
    let messageListener;
    const delay = () => new Promise((resolve) => setTimeout(resolve, 15));
    window.__testStorage = state;
    window.browser = {
      runtime: {
        id: "chatveil@test",
        onMessage: { addListener: (listener) => { messageListener = listener; } },
        sendMessage(message) {
          state.messages.push(structuredClone(message));
          return Promise.resolve(messageListener(message, { id: "chatveil@test" }));
        },
      },
      commands: { onCommand: { addListener() {} } },
      i18n: {
        getMessage: (key) => messages[key]?.message || "",
        getUILanguage: () => locale.replaceAll("_", "-"),
      },
      storage: {
        local: {
          async get() {
            await delay();
            if (state.failReads > 0) {
              state.failReads -= 1;
              throw new Error("Test read failure");
            }
            return structuredClone(state.values);
          },
          async set(patch) {
            await delay();
            if (state.failWrites > 0) {
              state.failWrites -= 1;
              throw new Error("Test write failure");
            }
            const previous = state.values;
            state.values = { ...state.values, ...structuredClone(patch) };
            state.writes += 1;
            const changes = Object.fromEntries(Object.entries(patch).map(([key, newValue]) => [key, {
              oldValue: previous[key], newValue,
            }]));
            for (const listener of listeners) listener(changes, "local");
          },
        },
        onChanged: { addListener: (listener) => listeners.push(listener) },
      },
    };
  }, { messages, locale, failReads });
  await page.goto(popupURL);
  // Exercise the real central writer, with only browser transport/storage mocked.
  await page.addScriptTag({ path: path.join(extension, "background.js") });
}

test("Portuguese settings apply immediately and tab disguise requires an explicit choice", async ({ page }) => {
  await openPopup(page, { locale: "pt_BR" });
  await expect(page.locator("#enabled")).toBeEnabled();
  await expect(page.locator("#enabled")).toBeChecked();
  await expect(page.locator("#disguiseTab")).not.toBeChecked();
  await expect(page.locator("#tabTitle")).toBeDisabled();
  await expect(page.locator("#contactName")).toHaveValue("Assistente");
  await expect(page.locator("#reset")).toHaveText("Restaurar padrão");

  await page.locator('label[for="disguiseTab"]').click();
  await expect(page.locator("#tabTitle")).toBeEnabled();
  await expect.poll(() => page.evaluate(() => window.__testStorage.values.chatveilSettings?.disguiseTab)).toBe(true);

  // A keyboard user can toggle the same accessible native input.
  await page.locator("#enabled").focus();
  await page.keyboard.press("Space");
  await expect.poll(() => page.evaluate(() => window.__testStorage.values.chatveilSettings?.enabled)).toBe(false);
  await expect(page.locator("#status")).toHaveText("Alterações salvas neste navegador.");
});

test("rapid edits preserve every changed field while asynchronous writes overlap", async ({ page }) => {
  await openPopup(page);
  await expect(page.locator("#enabled")).toBeEnabled();
  await page.locator("#contactName").fill("Project team");
  await page.locator("#colorScheme").selectOption("dark");
  await page.locator("#density").selectOption("compact");
  await page.locator('label[for="nativeControls"]').click();
  await expect.poll(() => page.evaluate(() => window.__testStorage.values.chatveilSettings)).toMatchObject({
    contactName: "Project team",
    colorScheme: "dark",
    density: "compact",
    nativeControls: true,
  });
  await page.locator("#reset").click();
  await expect.poll(() => page.evaluate(() => window.__testStorage.values.chatveilSettings)).toMatchObject({
    enabled: true,
    contactName: "Assistant",
    colorScheme: "system",
    density: "comfortable",
    nativeControls: false,
    disguiseTab: false,
  });
});

test("every edit reaches the background before asynchronous storage work finishes", async ({ page }) => {
  await openPopup(page);
  await expect(page.locator("#enabled")).toBeEnabled();
  const dispatched = await page.evaluate(() => {
    const name = document.getElementById("contactName");
    name.value = "First name";
    name.dispatchEvent(new Event("input", { bubbles: true }));
    name.value = "Final name";
    name.dispatchEvent(new Event("input", { bubbles: true }));
    const appearance = document.getElementById("colorScheme");
    appearance.value = "dark";
    appearance.dispatchEvent(new Event("change", { bubbles: true }));
    return { messages: window.__testStorage.messages.length, writes: window.__testStorage.writes };
  });
  expect(dispatched).toEqual({ messages: 3, writes: 0 });
  await expect.poll(() => page.evaluate(() => window.__testStorage.values.chatveilSettings)).toMatchObject({
    contactName: "Final name", colorScheme: "dark",
  });
  await expect(page.locator("#status")).toHaveText("Changes saved in this browser.");
});

test("read and write failures are visible and retry saves the pending choice", async ({ page }) => {
  await openPopup(page, { failReads: 1 });
  await expect(page.locator("#status")).toHaveText("Could not load settings.");
  await expect(page.locator("#enabled")).toBeDisabled();
  await page.locator("#retry").click();
  await expect(page.locator("#enabled")).toBeEnabled();

  await page.evaluate(() => { window.__testStorage.failWrites = 1; });
  await page.locator("#colorScheme").selectOption("dark");
  await expect(page.locator("#status")).toHaveText("Could not save. Please try again.");
  await expect(page.locator("#retry")).toBeVisible();
  await page.locator("#retry").click();
  await expect.poll(() => page.evaluate(() => window.__testStorage.values.chatveilSettings?.colorScheme)).toBe("dark");
  await expect(page.locator("#status")).toHaveText("Changes saved in this browser.");
});

test("settings updated by another extension context are reflected without a reload", async ({ page }) => {
  await openPopup(page);
  await expect(page.locator("#enabled")).toBeEnabled();
  await page.evaluate(() => browser.storage.local.set({
    chatveilSettings: { enabled: false, colorScheme: "light", contactName: "Updated elsewhere", disguiseTab: true },
  }));
  await expect(page.locator("#enabled")).not.toBeChecked();
  await expect(page.locator("#colorScheme")).toHaveValue("light");
  await expect(page.locator("#contactName")).toHaveValue("Updated elsewhere");
  await expect(page.locator("#tabTitle")).toBeEnabled();
});
