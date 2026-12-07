/* SPDX-License-Identifier: MIT */
(() => {
  "use strict";
  const {normalize, storageKey} = globalThis.ChatVeilSettings;
  let queue = Promise.resolve();
  browser.commands.onCommand.addListener((command) => {
    if (command !== "toggle-theme") return;
    queue = queue.then(async () => {
      const stored = await browser.storage.local.get(storageKey);
      const settings = normalize(stored[storageKey]);
      await browser.storage.local.set({[storageKey]: {...settings, enabled: !settings.enabled}});
    }).catch(() => {
      // Never log page content or credentials. The popup exposes storage errors.
    });
  });
})();
