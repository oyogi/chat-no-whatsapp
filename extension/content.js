/* SPDX-License-Identifier: MIT */
(() => {
  "use strict";
  // Content scripts run in Firefox's isolated world. Never bridge page messages
  // to privileged APIs, read authentication state, or make network requests.
  const api = globalThis.ChatVeilSettings;
  if (!api || globalThis.__chatveilController) return;
  globalThis.__chatveilController = true;

  const root = document.documentElement;
  const darkQuery = matchMedia("(prefers-color-scheme: dark)");
  const narrowQuery = matchMedia("(max-width: 768px)");
  const EDITOR = '[data-composer-markdown][contenteditable="true"], #prompt-textarea, textarea[data-id="root"]';
  const MESSAGE = '[data-message-author-role="user"], [data-message-author-role="assistant"]';
  const tracked = new Map();
  const owned = new Set();
  let settings = api.defaults;
  let main = null;
  let sidebar = null;
  let sidebarPanel = null;
  let header = null;
  let sidebarTools = null;
  let searchInput = null;
  let searchStatus = null;
  let backdrop = null;
  let timer = null;
  let suspended = false;
  let observing = false;
  let tabState = null;
  let query = "";
  let storageRevision = 0;

  const fallback = {
    sidebarHeading: "Conversations", searchChats: "Search this list",
    searchHint: "Filters conversations already loaded in the sidebar.",
    noChats: "No conversations in this list match your search.",
    conversationLabel: "Conversation", composerPlaceholder: "Message", newChat: "New conversation",
    toggleSidebar: "Open conversations", closeSidebar: "Close conversations",
    showNative: "Show ChatGPT controls", hideNative: "Hide ChatGPT controls",
    restoreChatGPT: "Restore original interface", saveError: "Could not save. Try again in the extension popup.",
    welcomeTitle: "Start a conversation", welcomeText: "Write a message below."
  };
  const t = (key) => browser.i18n.getMessage(key) || fallback[key] || key;

  function mark(element, name, value = "") {
    if (!element) return;
    if (!tracked.has(element)) tracked.set(element, new Map());
    const attributes = tracked.get(element);
    if (!attributes.has(name)) attributes.set(name, element.getAttribute(name));
    if (element.getAttribute(name) !== value) element.setAttribute(name, value);
  }

  function restoreAttribute(element, name) {
    const attributes = tracked.get(element);
    if (!attributes?.has(name)) return;
    const original = attributes.get(name);
    if (original === null) element.removeAttribute(name);
    else element.setAttribute(name, original);
    attributes.delete(name);
    if (!attributes.size) tracked.delete(element);
  }

  function restoreAll() {
    for (const [element, attributes] of tracked) {
      for (const [name, original] of attributes) {
        if (original === null) element.removeAttribute(name);
        else element.setAttribute(name, original);
      }
    }
    tracked.clear();
  }

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function own(node) {
    node.setAttribute("data-cv-owned", "");
    owned.add(node);
    return node;
  }

  const paths = {
    menu: "M4 6h16M4 12h16M4 18h16",
    plus: "M12 5v14M5 12h14",
    controls: "M4 7h10m4 0h2M4 17h2m4 0h10M14 4v6M8 14v6",
    close: "m6 6 12 12M6 18 18 6",
    restore: "M4 10a8 8 0 1 1 1 7M4 4v6h6",
    chat: "M5 4h11a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3H9l-4 3V4Z M9 8h6M9 12h4"
  };

  function icon(name) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    for (const [key, value] of Object.entries({viewBox: "0 0 24 24", width: "22", height: "22", fill: "none", stroke: "currentColor", "stroke-width": "1.7", "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true", focusable: "false"})) svg.setAttribute(key, value);
    const path = document.createElementNS(svg.namespaceURI, "path");
    path.setAttribute("d", paths[name]);
    svg.append(path);
    return svg;
  }

  function button(name, label, action, className = "") {
    const node = element("button", `cv-icon-button ${className}`.trim());
    node.type = "button";
    node.title = label;
    node.setAttribute("aria-label", label);
    node.append(icon(name));
    node.addEventListener("click", action);
    return node;
  }

  function newChatLink() {
    const link = element("a", "cv-icon-button");
    link.href = "/";
    link.title = t("newChat");
    link.setAttribute("aria-label", t("newChat"));
    link.append(icon("plus"));
    return link;
  }

  function updateSettings(patch, origin) {
    browser.runtime.sendMessage({type: "chatveil:update-settings", patch}).then((result) => {
      if (!result?.ok) throw new Error("Settings unavailable");
    }).catch(() => {
      if (origin?.isConnected) {
        origin.title = t("saveError");
        origin.setAttribute("aria-label", t("saveError"));
      }
    });
  }

  function setSidebar(open, returnFocus = true) {
    open = Boolean(open && narrowQuery.matches && sidebarPanel);
    mark(root, "data-cv-sidebar-open", String(open));
    const toggle = header?.querySelector(".cv-sidebar-toggle");
    toggle?.setAttribute("aria-expanded", String(open));
    if (backdrop) backdrop.hidden = !open;
    if (open) {
      mark(main, "inert", "");
      mark(sidebarPanel, "role", "dialog");
      mark(sidebarPanel, "aria-modal", "true");
      mark(sidebarPanel, "aria-label", t("sidebarHeading"));
      // Wait until the native off-canvas sidebar becomes focusable.
      requestAnimationFrame(() => {
        if (root.getAttribute("data-cv-sidebar-open") === "true") searchInput?.focus();
      });
    } else {
      restoreAttribute(main, "inert");
      for (const name of ["role", "aria-modal", "aria-label"]) restoreAttribute(sidebarPanel, name);
      if (returnFocus && toggle?.isConnected) toggle.focus();
    }
  }

  function createHeader() {
    header = own(element("div", "cv-chat-header"));
    const toggle = button("menu", t("toggleSidebar"), () => {
      if (narrowQuery.matches) { setSidebar(true); return; }
      const nativeToggle = document.querySelector('[data-testid="open-sidebar-button"], button[aria-label="Toggle sidebar"], button[aria-label="Alternar barra lateral"], button[aria-label="Open sidebar"], button[aria-label="Abrir barra lateral"]');
      if (nativeToggle) nativeToggle.click();
      else updateSettings({nativeControls: true}, toggle);
    }, "cv-sidebar-toggle");
    toggle.setAttribute("aria-expanded", "false");
    const avatar = element("span", "cv-avatar");
    avatar.setAttribute("aria-hidden", "true");
    avatar.append(icon("chat"));
    const contact = element("div", "cv-contact");
    contact.append(element("strong", "cv-contact-name", settings.contactName), element("small", "", t("conversationLabel")));
    const actions = element("div", "cv-header-actions");
    const controls = button("controls", t("showNative"), (event) => updateSettings({nativeControls: !settings.nativeControls}, event.currentTarget), "cv-native-toggle");
    const restore = button("restore", t("restoreChatGPT"), (event) => updateSettings({enabled: false}, event.currentTarget));
    actions.append(newChatLink(), controls, restore);
    header.append(toggle, avatar, contact, actions);
    main.prepend(header);
  }

  function createSidebarTools() {
    // Work's sidebar contains a navigation rail. Place additions inside its
    // navigation root rather than moving/replacing the React-owned rail.
    const target = sidebar.querySelector("[data-sidebar-navigation-root]") || sidebar;
    sidebarTools = own(element("div", "cv-sidebar-tools"));
    const heading = element("div", "cv-sidebar-heading");
    heading.append(element("h2", "", t("sidebarHeading")));
    const actions = element("div", "cv-header-actions");
    actions.append(newChatLink(), button("close", t("closeSidebar"), () => setSidebar(false), "cv-sidebar-close"));
    heading.append(actions);
    const label = element("label", "cv-search-label");
    const searchText = element("span", "cv-visually-hidden", t("searchChats"));
    searchInput = element("input", "cv-search");
    searchInput.type = "search";
    searchInput.autocomplete = "off";
    searchInput.spellcheck = false;
    searchInput.placeholder = t("searchChats");
    searchInput.title = t("searchHint");
    searchInput.setAttribute("aria-label", t("searchChats"));
    searchInput.maxLength = 120;
    searchInput.value = query;
    searchInput.addEventListener("input", () => { query = searchInput.value; filterChats(); });
    searchInput.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && searchInput.value) {
        event.preventDefault();
        event.stopPropagation();
        searchInput.value = query = "";
        filterChats();
      }
    });
    label.append(searchText, searchInput);
    searchStatus = element("p", "cv-empty-search");
    searchStatus.hidden = true;
    searchStatus.setAttribute("role", "status");
    searchStatus.setAttribute("aria-live", "polite");
    sidebarTools.append(heading, label, searchStatus);
    target.prepend(sidebarTools);
  }

  function fold(value) { return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase(); }

  function filterChats() {
    if (!sidebar) return;
    const needle = fold(query.trim());
    let matches = 0;
    for (const anchor of sidebar.querySelectorAll('a[href*="/c/"]')) {
      const url = new URL(anchor.getAttribute("href"), location.origin);
      if (url.origin !== location.origin || !url.pathname.includes("/c/")) continue;
      const row = anchor.closest("[data-sidebar-archive-chatgpt-id], [data-sidebar-item], li") || anchor;
      const title = row.querySelector("[data-thread-title]") || anchor;
      const initial = Array.from((title.textContent || "C").trim())[0] || "C";
      mark(row, "data-cv-initial", initial.toLocaleUpperCase());
      const visible = !needle || fold(title.textContent || "").includes(needle);
      if (visible) { restoreAttribute(row, "data-cv-filtered"); matches++; }
      else mark(row, "data-cv-filtered");
    }
    if (searchStatus) {
      const empty = Boolean(needle && !matches);
      if (searchStatus.hidden === empty) searchStatus.hidden = !empty;
      const status = empty ? t("noChats") : "";
      if (searchStatus.textContent !== status) searchStatus.textContent = status;
    }
  }

  function decorate() {
    for (const message of main.querySelectorAll(MESSAGE)) {
      const role = message.getAttribute("data-message-author-role");
      mark(message, "data-cv-message", role);
      const turn = message.closest('[data-testid^="conversation-turn-"], article[data-turn]');
      if (turn && main.contains(turn) && turn !== message) mark(turn, "data-cv-turn", role);
    }
    for (const form of main.querySelectorAll('form[data-chatgpt-composer], form[data-thread-find-composer]')) mark(form, "data-cv-composer");
    const editor = main.querySelector(EDITOR);
    if (editor?.closest("form")) mark(editor.closest("form"), "data-cv-composer");
    if (editor) {
      mark(editor, "data-cv-placeholder", t("composerPlaceholder"));
      mark(editor, "aria-label", t("composerPlaceholder"));
      if (editor.tagName === "TEXTAREA" || editor.hasAttribute("placeholder")) mark(editor, "placeholder", t("composerPlaceholder"));
    }
    for (const nativeHeader of main.querySelectorAll('[data-app-shell-titlebar], #page-header, #conversation-header, :scope > header')) mark(nativeHeader, "data-cv-native-header");
    const home = main.querySelector("[data-home-feed-composer]");
    if (home) {
      mark(home, "data-cv-home");
      for (const heading of main.querySelectorAll("h1")) {
        if (!heading.closest('[data-cv-message], [role="dialog"]')) mark(heading, "data-cv-home-heading");
      }
    }
    // Detached native nodes should not be retained during long SPA sessions.
    for (const node of tracked.keys()) if (!node.isConnected) tracked.delete(node);
    for (const node of owned) if (!node.isConnected) owned.delete(node);
  }

  function appearance() {
    mark(root, "data-cv-theme", settings.colorScheme === "system" ? (darkQuery.matches ? "dark" : "light") : settings.colorScheme);
    mark(root, "data-cv-density", settings.density);
    mark(root, "data-cv-controls", String(settings.nativeControls));
    const name = header?.querySelector(".cv-contact-name");
    if (name && name.textContent !== settings.contactName) name.textContent = settings.contactName;
    const control = header?.querySelector(".cv-native-toggle");
    if (control) {
      const label = t(settings.nativeControls ? "hideNative" : "showNative");
      control.title = label;
      control.setAttribute("aria-label", label);
      control.setAttribute("aria-pressed", String(settings.nativeControls));
    }
    const sidebarToggle = header?.querySelector(".cv-sidebar-toggle");
    if (sidebarToggle) sidebarToggle.hidden = !sidebar && !document.querySelector('[data-testid="open-sidebar-button"], button[aria-label="Toggle sidebar"], button[aria-label="Alternar barra lateral"], button[aria-label="Open sidebar"], button[aria-label="Abrir barra lateral"]');
  }

  function updateTab() {
    if (!settings.disguiseTab || root.getAttribute("data-cv-active") !== "true") { restoreTab(); return; }
    if (!tabState) {
      tabState = {title: document.title, appliedTitle: null, icons: new Map(), extraIcon: null};
      headObserver.observe(document.head, {childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["href", "rel", "type", "sizes"]});
    }
    if (document.title !== tabState.appliedTitle) tabState.title = document.title;
    if (document.title !== settings.tabTitle) document.title = settings.tabTitle;
    tabState.appliedTitle = settings.tabTitle;
    const iconURL = browser.runtime.getURL("assets/icon.svg");
    const icons = [...document.head.querySelectorAll('link[rel~="icon"]')].filter((link) => link !== tabState.extraIcon);
    const applied = {href: iconURL, type: "image/svg+xml", sizes: "any"};
    for (const link of icons) {
      if (!tabState.icons.has(link)) tabState.icons.set(link, {href: link.getAttribute("href"), type: link.getAttribute("type"), sizes: link.getAttribute("sizes")});
      const saved = tabState.icons.get(link);
      for (const [name, value] of Object.entries(applied)) {
        // A SPA may replace only href. Do not mistake our other attributes
        // for updated native metadata when tracking the next original icon.
        if (link.getAttribute(name) !== value) {
          saved[name] = link.getAttribute(name);
          link.setAttribute(name, value);
        }
      }
    }
    if (!icons.length && !tabState.extraIcon?.isConnected) {
      const link = document.createElement("link");
      link.rel = "icon";
      link.type = "image/svg+xml";
      link.href = iconURL;
      link.setAttribute("data-cv-owned", "");
      tabState.extraIcon = link;
      document.head.append(link);
    }
    for (const link of tabState.icons.keys()) if (!link.isConnected) tabState.icons.delete(link);
  }

  function restoreTab() {
    if (!tabState) return;
    headObserver.disconnect();
    if (document.title === tabState.appliedTitle) document.title = tabState.title;
    const iconURL = browser.runtime.getURL("assets/icon.svg");
    const applied = {href: iconURL, type: "image/svg+xml", sizes: "any"};
    for (const [link, saved] of tabState.icons) {
      if (!link.isConnected) continue;
      for (const [name, value] of Object.entries(saved)) {
        if (link.getAttribute(name) !== applied[name]) continue;
        if (value === null) link.removeAttribute(name);
        else link.setAttribute(name, value);
      }
    }
    tabState.extraIcon?.remove();
    tabState = null;
  }

  function deactivate() {
    clearTimeout(timer);
    timer = null;
    restoreTab();
    restoreAll();
    for (const node of owned) node.remove();
    owned.clear();
    main = sidebar = sidebarPanel = header = sidebarTools = searchInput = searchStatus = backdrop = null;
    query = "";
  }

  function refresh() {
    timer = null;
    if (suspended || !settings.enabled) { deactivate(); return; }
    const editor = document.querySelector(EDITOR);
    const nextMain = editor?.closest("main") || document.querySelector("main[data-app-shell-main-surface]") || document.querySelector("main");
    // Unknown/login/app-only surfaces remain native. A recognized editor or
    // conversation message is required before any page-wide styling activates.
    if (!nextMain || (!nextMain.querySelector(EDITOR) && !nextMain.querySelector(MESSAGE))) { deactivate(); return; }
    if (main && main !== nextMain) deactivate();
    main = nextMain;
    mark(main, "data-cv-main");
    mark(root, "data-cv-active", "true");
    const nextSidebar = document.querySelector("#app-shell-sidebar") || document.querySelector("#history") || document.querySelector('[data-testid="sidebar"]');
    if (sidebar !== nextSidebar) {
      setSidebar(false, false);
      sidebarTools?.remove();
      sidebarTools = null;
      sidebar = nextSidebar;
      sidebarPanel = sidebar?.closest("aside[data-app-shell-left-panel-appearance], aside") || sidebar;
    }
    if (sidebar) {
      mark(sidebar, "data-cv-sidebar");
      mark(sidebarPanel, "data-cv-sidebar-panel");
      if (!sidebarTools?.isConnected) createSidebarTools();
    }
    if (!header?.isConnected) createHeader();
    if (!backdrop?.isConnected) {
      backdrop = own(element("button", "cv-backdrop"));
      backdrop.type = "button";
      backdrop.hidden = true;
      backdrop.setAttribute("aria-label", t("closeSidebar"));
      backdrop.addEventListener("click", () => setSidebar(false));
      document.body.append(backdrop);
    }
    appearance();
    decorate();
    filterChats();
    updateTab();
  }

  function schedule() {
    if (!timer && !suspended && settings.enabled) timer = setTimeout(refresh, 100);
  }

  const observer = new MutationObserver((records) => {
    for (const record of records) {
      const target = record.target.nodeType === Node.ELEMENT_NODE ? record.target : record.target.parentElement;
      if (target?.closest("[data-cv-owned]")) continue;
      // Text-token streaming inside an already decorated message needs no scan.
      if (target?.closest("[data-cv-message]") && record.type === "childList") continue;
      if (record.type === "attributes" || [...record.addedNodes, ...record.removedNodes].some((node) => node.nodeType === Node.ELEMENT_NODE && !node.hasAttribute("data-cv-owned"))) { schedule(); break; }
    }
  });
  const headObserver = new MutationObserver(updateTab);

  function applySettings(next) {
    settings = api.normalize(next);
    if (settings.enabled && !suspended) {
      if (!observing) {
        observer.observe(document.body, {childList: true, subtree: true, attributes: true, attributeFilter: ["data-message-author-role", "data-testid", "data-composer-placement", "data-app-shell-main-surface", "data-app-shell-sidebar-open"]});
        observing = true;
      }
      refresh();
    } else {
      observer.disconnect();
      observing = false;
      deactivate();
    }
  }

  browser.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes[api.storageKey]) {
      storageRevision++;
      applySettings(changes[api.storageKey].newValue);
    }
  });
  darkQuery.addEventListener("change", () => { if (settings.enabled && main) appearance(); });
  narrowQuery.addEventListener("change", () => { if (main) setSidebar(false, false); });
  window.addEventListener("popstate", schedule);
  window.addEventListener("pageshow", () => { if (suspended) { suspended = false; applySettings(settings); } });
  window.addEventListener("pagehide", () => { suspended = true; observer.disconnect(); observing = false; deactivate(); });
  document.addEventListener("click", (event) => {
    if (narrowQuery.matches && sidebar?.contains(event.target) && event.target.closest("a[href]")) setSidebar(false, false);
  });
  document.addEventListener("keydown", (event) => {
    if (root.getAttribute("data-cv-sidebar-open") !== "true") return;
    if (event.key === "Escape") { event.preventDefault(); setSidebar(false); }
    if (event.key === "Tab" && sidebar) {
      const nodes = [...sidebar.querySelectorAll('a[href],button,input,select,textarea,[tabindex="0"]')].filter((node) => !node.disabled && node.tabIndex >= 0 && node.getClientRects().length && !node.closest("[data-cv-filtered], [inert]"));
      const first = nodes[0], last = nodes.at(-1);
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    }
  });
  const initialRevision = storageRevision;
  browser.storage.local.get(api.storageKey).then((stored) => {
    if (storageRevision === initialRevision) applySettings(stored[api.storageKey]);
  }).catch(() => {
    // Without reliable preferences, leave the original interface intact.
    applySettings({...api.defaults, enabled: false});
  });
})();
