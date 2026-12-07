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
  let storedSettings = { ...defaults };
  const pending = new Map();
  let requestRevision = 0;
  let storageRevision = 0;
  let activeRequests = 0;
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

  function pendingValues() {
    return Object.fromEntries([...pending].map(([key, entry]) => [key, entry.value]));
  }

  function refreshCurrent() {
    current = normalize({ ...storedSettings, ...pendingValues() });
    render();
  }

  function saveStatus() {
    if ([...pending.values()].some((entry) => entry.failed)) setStatus("saveError", true);
    else setStatus(activeRequests ? "savingStatus" : "savedStatus");
  }

  async function sendPatch(patch, revision) {
    const observedStorageRevision = storageRevision;
    activeRequests += 1;
    saveStatus();
    try {
      // Send immediately; the background serializes storage work even if this
      // popup closes before the response arrives. Do not queue locally first.
      const response = await browser.runtime.sendMessage({ type: "chatveil:update-settings", patch });
      if (!response?.ok || !response.settings) throw new Error("Settings were not saved");
      if (storageRevision === observedStorageRevision) storedSettings = normalize(response.settings);
      for (const key of Object.keys(patch)) if (pending.get(key)?.revision === revision) pending.delete(key);
    } catch {
      for (const key of Object.keys(patch)) {
        const entry = pending.get(key);
        if (entry?.revision === revision) entry.failed = true;
      }
    } finally {
      activeRequests -= 1;
      refreshCurrent();
      saveStatus();
    }
  }

  function queueChange(patch) {
    const revision = ++requestRevision;
    for (const [key, value] of Object.entries(patch)) pending.set(key, { value, revision, failed: false });
    current = normalize({ ...storedSettings, ...pendingValues() });
    fields.tabTitle.disabled = !current.disguiseTab;
    void sendPatch(patch, revision);
  }

  async function initialize() {
    setStatus("loadingStatus");
    const initialRevision = storageRevision;
    try {
      const stored = await browser.storage.local.get(storageKey);
      if (storageRevision === initialRevision) storedSettings = normalize(stored[storageKey]);
      current = storedSettings;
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
    if (initialized) {
      const patch = Object.fromEntries([...pending].filter(([, entry]) => entry.failed).map(([key, entry]) => [key, entry.value]));
      if (Object.keys(patch).length) queueChange(patch);
    }
    else void initialize();
  });

  browser.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== "local" || !Object.hasOwn(changes, storageKey)) return;
    storageRevision += 1;
    storedSettings = normalize(changes[storageKey].newValue);
    if (initialized) refreshCurrent();
  });

  void initialize();
})();
