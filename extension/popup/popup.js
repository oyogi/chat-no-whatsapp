/* SPDX-License-Identifier: MIT */
(() => {
  "use strict";

  const { defaults, normalize, storageKey } = globalThis.ChatVeilSettings;
  const form = document.getElementById("settings");
  const status = document.getElementById("status");
  const resetButton = document.getElementById("reset");
  const retryButton = document.getElementById("retry");
  const fields = Object.fromEntries(Object.keys(defaults).map((key) => [key, document.getElementById(key)]));
  let current = { ...defaults };
  let pending = {};
  let inFlight = {};
  let writing = false;
  let initialized = false;

  const message = (key) => browser.i18n.getMessage(key) || key;

  document.documentElement.lang = browser.i18n.getUILanguage().replaceAll("_", "-");
  for (const node of document.querySelectorAll("[data-i18n]")) {
    node.textContent = message(node.dataset.i18n);
  }
  fields.contactName.placeholder = defaults.contactName;
  fields.tabTitle.placeholder = defaults.tabTitle;

  function setStatus(key, error = false) {
    const value = message(key);
    if (status.textContent !== value) status.textContent = value;
    status.dataset.error = String(error);
    retryButton.hidden = !error;
  }

  function render({ force = false } = {}) {
    for (const [key, control] of Object.entries(fields)) {
      if (control.type === "checkbox") {
        control.checked = current[key];
      } else if (force || document.activeElement !== control) {
        control.value = current[key];
      }
    }
    fields.tabTitle.disabled = !current.disguiseTab;
  }

  // Serialize writes, coalescing changes received while a write is underway.
  // Starting immediately avoids losing a trailing timer when the popup closes.
  async function savePending() {
    if (writing || !initialized || Object.keys(pending).length === 0) return;
    writing = true;
    setStatus("savingStatus");
    try {
      while (Object.keys(pending).length > 0) {
        inFlight = pending;
        pending = {};
        const stored = await browser.storage.local.get(storageKey);
        const merged = normalize({ ...normalize(stored[storageKey]), ...inFlight });
        await browser.storage.local.set({ [storageKey]: merged });
        current = normalize({ ...merged, ...pending });
        inFlight = {};
      }
      render();
      setStatus("savedStatus");
    } catch {
      pending = { ...inFlight, ...pending };
      inFlight = {};
      setStatus("saveError", true);
    } finally {
      writing = false;
    }
  }

  function queueChange(patch) {
    pending = { ...pending, ...patch };
    current = normalize({ ...current, ...patch });
    fields.tabTitle.disabled = !current.disguiseTab;
    void savePending();
  }

  async function initialize() {
    setStatus("loadingStatus");
    try {
      const stored = await browser.storage.local.get(storageKey);
      current = normalize(stored[storageKey]);
      initialized = true;
      form.disabled = false;
      resetButton.disabled = false;
      render({ force: true });
      setStatus("localStatus");
    } catch {
      setStatus("loadError", true);
    }
  }

  for (const [key, control] of Object.entries(fields)) {
    const eventName = control.type === "text" ? "input" : "change";
    control.addEventListener(eventName, () => {
      queueChange({ [key]: control.type === "checkbox" ? control.checked : control.value });
    });
    if (control.type === "text") {
      control.addEventListener("blur", () => { control.value = current[key]; });
    }
  }

  resetButton.addEventListener("click", () => {
    current = { ...defaults };
    render({ force: true });
    queueChange(defaults);
  });

  retryButton.addEventListener("click", () => {
    if (initialized) void savePending();
    else void initialize();
  });

  browser.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== "local" || !Object.hasOwn(changes, storageKey) || !initialized) return;
    current = normalize({ ...normalize(changes[storageKey].newValue), ...inFlight, ...pending });
    render();
  });

  void initialize();
})();
