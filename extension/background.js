/* SPDX-License-Identifier: MIT */
(() => {
  "use strict";
  const {defaults, normalize, storageKey} = globalThis.ChatVeilSettings;
  const allowed = Object.keys(defaults);
  let queue = Promise.resolve();

  // One writer owns every read/merge/write, including keyboard commands.
  // The background receives a popup edit before any asynchronous storage read,
  // so closing the popup does not discard an edit already sent here.
  function enqueue(change) {
    const operation = queue.then(async () => {
      const stored = await browser.storage.local.get(storageKey);
      const current = normalize(stored[storageKey]);
      const patch = typeof change === "function" ? change(current) : change;
      const settings = normalize({...current, ...patch});
      await browser.storage.local.set({[storageKey]: settings});
      return {ok: true, settings};
    }).catch(() => ({ok: false}));
    queue = operation.then(() => undefined);
    return operation;
  }

  browser.runtime.onMessage.addListener((message, sender) => {
    if (sender?.id !== browser.runtime.id || message?.type !== "chatveil:update-settings") return undefined;
    const input = message.patch;
    if (!input || typeof input !== "object" || Array.isArray(input)) return Promise.resolve({ok: false});
    const patch = {};
    for (const key of allowed) if (Object.hasOwn(input, key)) patch[key] = input[key];
    return enqueue(patch);
  });

  browser.commands.onCommand.addListener((command) => {
    if (command !== "toggle-theme") return;
    return enqueue((current) => ({enabled: !current.enabled}));
  });
})();
