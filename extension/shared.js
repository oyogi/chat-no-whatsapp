/* SPDX-License-Identifier: MIT */
(() => {
  "use strict";

  const localized = (key, fallback) => {
    try {
      return globalThis.browser?.i18n?.getMessage(key) || fallback;
    } catch {
      return fallback;
    }
  };

  const defaults = Object.freeze({
    enabled: true,
    colorScheme: "system",
    disguiseTab: false,
    tabTitle: localized("defaultTabTitle", "Conversas"),
    contactName: localized("defaultContactName", "Assistente"),
    density: "comfortable",
    nativeControls: false,
  });

  const cleanText = (value, fallback, limit) => {
    if (typeof value !== "string") return fallback;
    const text = value.replace(/[\u0000-\u001f\u007f]/gu, " ").replace(/\s+/gu, " ").trim();
    return Array.from(text).slice(0, limit).join("") || fallback;
  };

  const normalize = (value) => {
    const input = value && typeof value === "object" && !Array.isArray(value) ? value : {};
    return {
      enabled: typeof input.enabled === "boolean" ? input.enabled : defaults.enabled,
      colorScheme: ["system", "light", "dark"].includes(input.colorScheme)
        ? input.colorScheme : defaults.colorScheme,
      disguiseTab: typeof input.disguiseTab === "boolean" ? input.disguiseTab : defaults.disguiseTab,
      tabTitle: cleanText(input.tabTitle, defaults.tabTitle, 64),
      contactName: cleanText(input.contactName, defaults.contactName, 40),
      density: ["comfortable", "compact"].includes(input.density) ? input.density : defaults.density,
      nativeControls: typeof input.nativeControls === "boolean" ? input.nativeControls : defaults.nativeControls,
    };
  };

  globalThis.ChatVeilSettings = Object.freeze({ defaults, normalize, storageKey: "chatveilSettings" });
})();
