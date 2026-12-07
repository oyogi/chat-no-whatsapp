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
  // Work's conversation-role attributes belong to screen-reader headings.
  // The visible messages have distinct semantic containers instead.
  const USER_MESSAGE = '[data-message-author-role="user"], [data-user-message-bubble="true"]';
  const ASSISTANT_MESSAGE = '[data-message-author-role="assistant"], [data-chatgpt-assistant-response]';
  const MESSAGE = `${USER_MESSAGE}, ${ASSISTANT_MESSAGE}`;
  const TAB_TITLE = "WhatsApp";
  const TAB_ICON = "assets/whatsapp-tab.webp";
  const DIALOG = '[role="dialog"], [role="alertdialog"]';
  const pageEditor = scope => [...scope.querySelectorAll(EDITOR)].find(node => !node.closest(DIALOG));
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
  let filters = null;
  let classicRail = null;
  let activeMenu = null;
  let backdrop = null;
  let timer = null;
  let suspended = false;
  let observing = false;
  let tabState = null;
  let query = "";
  let category = "all";
  let storageRevision = 0;

  const fallback = {
    sidebarHeading: "Conversations", searchChats: "Search this list",
    searchHint: "Filters conversations already loaded in the sidebar.",
    noChats: "No conversations in this list match your search.",
    conversationLabel: "Conversation", composerPlaceholder: "Message", newChat: "New conversation",
    toggleSidebar: "Open conversations", closeSidebar: "Close conversations",
    showNative: "Show ChatGPT controls", hideNative: "Hide ChatGPT controls",
    restoreChatGPT: "Restore original interface", saveError: "Could not save. Try again in the extension popup.",
    welcomeTitle: "Start a conversation", welcomeText: "Write a message below.",
    filterAll: "All", filterChats: "Chats", filterProjects: "Projects", filterTasks: "Tasks",
    projectLabel: "Project", taskLabel: "Task", conversationMenu: "Conversation options",
    switchAppearance: "Switch light / dark appearance", searchConversations: "Search conversations"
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
    chat: "M20 11.5a8 8 0 0 1-8 8H5l-3 2 1.5-5A8 8 0 1 1 20 11.5Z M7 8h9M7 12h7",
    person: "M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0M4 21v-2a8 8 0 0 1 16 0v2",
    search: "M16 16l5 5M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0",
    more: "M12 5h.01M12 12h.01M12 19h.01",
    moon: "M20.4 14.2A8.5 8.5 0 0 1 9.8 3.6 8.5 8.5 0 1 0 20.4 14.2Z"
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
    link.classList.add("cv-new-chat");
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

  function focusSearch() {
    if (narrowQuery.matches) setSidebar(true);
    else if (searchInput) searchInput.focus();
    else updateSettings({nativeControls: true});
  }

  function closeMenu(returnFocus = false) {
    if (!activeMenu) return;
    const {menu, trigger} = activeMenu;
    menu.hidden = true;
    trigger.setAttribute("aria-expanded", "false");
    activeMenu = null;
    if (returnFocus) trigger.focus();
  }

  function menuButton() {
    const wrapper = element("div", "cv-menu-wrapper");
    const menu = element("div", "cv-menu");
    menu.hidden = true;
    menu.setAttribute("role", "menu");
    menu.setAttribute("aria-label", t("conversationMenu"));
    const trigger = button("more", t("conversationMenu"), () => {
      const open = menu.hidden;
      closeMenu();
      if (!open) return;
      menu.hidden = false;
      trigger.setAttribute("aria-expanded", "true");
      activeMenu = {menu, trigger};
      menu.querySelector("button")?.focus();
    }, "cv-menu-toggle");
    trigger.setAttribute("aria-haspopup", "menu");
    trigger.setAttribute("aria-expanded", "false");
    const items = [
      ["controls", settings.nativeControls ? "hideNative" : "showNative", "cv-native-toggle", () => ({nativeControls: !settings.nativeControls})],
      ["moon", "switchAppearance", "", () => ({colorScheme: root.getAttribute("data-cv-theme") === "dark" ? "light" : "dark"})],
      ["restore", "restoreChatGPT", "", () => ({enabled: false})]
    ];
    for (const [glyph, label, className, patch] of items) {
      const item = button(glyph, t(label), () => { updateSettings(patch(), item); closeMenu(true); }, className);
      item.setAttribute("role", "menuitem");
      item.append(element("span", "cv-menu-label", t(label)));
      menu.append(item);
    }
    wrapper.addEventListener("keydown", event => {
      if (event.key === "Escape" && !menu.hidden) { event.preventDefault(); event.stopPropagation(); closeMenu(true); }
      if (menu.hidden || !["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
      event.preventDefault();
      const buttons = [...menu.querySelectorAll("button")];
      const index = buttons.indexOf(document.activeElement);
      const next = event.key === "Home" ? 0 : event.key === "End" ? buttons.length - 1 :
        (index + (event.key === "ArrowDown" ? 1 : -1) + buttons.length) % buttons.length;
      buttons[next]?.focus();
    });
    wrapper.addEventListener("focusout", () => queueMicrotask(() => {
      if (activeMenu?.menu === menu && !wrapper.contains(document.activeElement)) closeMenu();
    }));
    wrapper.append(trigger, menu);
    return wrapper;
  }

  function decorateNavigation() {
    const navigation = sidebar.querySelector("[data-sidebar-navigation-root]") || sidebar;
    mark(navigation, "data-cv-navigation");
    const rail = sidebar.querySelector('nav:has([data-sidebar-destination])');
    if (rail) {
      mark(rail, "data-cv-rail");
      const home = rail.querySelector('[data-sidebar-destination="builtin:home"]');
      if (home && !home.querySelector(".cv-rail-glyph")) {
        for (const original of home.querySelectorAll("svg")) mark(original, "data-cv-native-rail-icon");
        const glyph = own(element("span", "cv-rail-glyph"));
        glyph.setAttribute("aria-hidden", "true");
        glyph.append(icon("chat"));
        home.append(glyph);
      }
    }
    else if (sidebarPanel !== sidebar && !classicRail?.isConnected) {
      classicRail = own(element("nav", "cv-rail"));
      classicRail.setAttribute("aria-label", t("sidebarHeading"));
      const top = element("div", "cv-rail-top");
      const chats = button("chat", t("sidebarHeading"), () => {
        category = "all";
        if (searchInput) searchInput.value = query = "";
        filterChats();
        focusSearch();
      }, "cv-rail-current");
      chats.setAttribute("aria-pressed", "true");
      top.append(chats, button("search", t("searchConversations"), focusSearch), newChatLink());
      const bottom = element("div", "cv-rail-bottom");
      bottom.append(button("moon", t("switchAppearance"), event => updateSettings({colorScheme: root.getAttribute("data-cv-theme") === "dark" ? "light" : "dark"}, event.currentTarget)), menuButton());
      classicRail.append(top, bottom);
      sidebar.before(classicRail);
    }
    for (const node of sidebar.querySelectorAll('[data-slate-sidebar-content], .native-sidebar-actions')) {
      // Never hide a container that also owns the conversation list.
      if (!node.querySelector('a[href*="/c/"], [data-app-action-sidebar-thread-row]')) mark(node, "data-cv-native-sidebar-head");
    }
    // In the current Work shell, the wordmark and history share their outer
    // container. Hide only the sibling branch that owns the native wordmark.
    for (const wordmark of sidebar.querySelectorAll("[data-sidebar-wordmark]")) {
      let branch = wordmark;
      while (branch.parentElement && branch.parentElement !== navigation && !branch.parentElement.querySelector('[data-app-action-sidebar-scroll], a[href*="/c/"]')) branch = branch.parentElement;
      if (!branch.querySelector('a[href*="/c/"], [data-app-action-sidebar-scroll]')) mark(branch, "data-cv-native-sidebar-head");
    }
    for (let wrapper = sidebar.parentElement; wrapper && wrapper !== sidebarPanel; wrapper = wrapper.parentElement) mark(wrapper, "data-cv-sidebar-shell");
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
    avatar.append(icon("person"));
    const contact = element("div", "cv-contact");
    contact.append(element("strong", "cv-contact-name", settings.contactName));
    const actions = element("div", "cv-header-actions");
    actions.append(button("search", t("searchConversations"), focusSearch), menuButton());
    header.append(toggle, avatar, contact, actions);
    main.prepend(header);
  }

  function createSidebarTools() {
    // Work's sidebar contains a navigation rail. Place additions inside its
    // navigation root rather than moving/replacing the React-owned rail.
    const target = sidebar.querySelector("[data-sidebar-navigation-root]") || sidebar;
    sidebarTools = own(element("div", "cv-sidebar-tools"));
    const heading = element("div", "cv-sidebar-heading");
    heading.append(element("h2", "", "WhatsApp"));
    const actions = element("div", "cv-header-actions");
    actions.append(menuButton(), newChatLink(), button("close", t("closeSidebar"), () => setSidebar(false), "cv-sidebar-close"));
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
    label.append(icon("search"), searchText, searchInput);
    filters = element("div", "cv-filters");
    filters.setAttribute("role", "group");
    filters.setAttribute("aria-label", t("sidebarHeading"));
    for (const [key, labelKey] of [["all", "filterAll"], ["chat", "filterChats"], ["project", "filterProjects"], ["task", "filterTasks"]]) {
      const filter = element("button", "cv-filter", t(labelKey));
      filter.type = "button";
      filter.dataset.cvCategory = key;
      filter.setAttribute("aria-pressed", String(key === category));
      filter.addEventListener("click", () => { category = key; filterChats(); });
      filters.append(filter);
    }
    searchStatus = element("p", "cv-empty-search");
    searchStatus.hidden = true;
    searchStatus.setAttribute("role", "status");
    searchStatus.setAttribute("aria-live", "polite");
    sidebarTools.append(heading, label, filters, searchStatus);
    target.prepend(sidebarTools);
  }

  function fold(value) { return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase(); }

  function filterChats() {
    if (!sidebar) return;
    const needle = fold(query.trim());
    const rows = new Map();
    for (const anchor of sidebar.querySelectorAll('a[href*="/c/"]')) {
      let url;
      try { url = new URL(anchor.getAttribute("href"), location.origin); } catch { continue; }
      if (url.origin !== location.origin || !url.pathname.includes("/c/")) continue;
      const row = anchor.closest("[data-sidebar-archive-chatgpt-id], [data-sidebar-item], li") || anchor;
      rows.set(row, {kind: "chat", link: anchor});
    }
    for (const [selector, kind] of [["[data-app-action-sidebar-project-row]", "project"], ["[data-app-action-sidebar-thread-row]", "task"]]) {
      for (const row of sidebar.querySelectorAll(selector)) {
        const link = row.getAttribute("role") === "button" ? (row.querySelector("[data-marquee-text]") || row) : (row.querySelector("a,button") || row);
        if (!rows.has(row)) rows.set(row, {kind, link});
      }
    }
    const kinds = new Set([...rows.values()].map(row => row.kind));
    if (category !== "all" && !kinds.has(category)) category = "all";
    for (const filter of filters?.children || []) {
      const key = filter.dataset.cvCategory;
      filter.hidden = key !== "all" && !kinds.has(key);
      filter.setAttribute("aria-pressed", String(key === category));
    }
    let matches = 0;
    for (const [row, {kind, link}] of rows) {
      const titleNode = row.querySelector("[data-thread-title], [data-marquee-content]") || link;
      const title = (row.getAttribute("data-app-action-sidebar-project-label") || titleNode.textContent || "").replace(/\s+/g, " ").trim();
      const initial = Array.from(title)[0] || "C";
      mark(row, "data-cv-chat-row");
      mark(row, "data-cv-row-kind", kind);
      mark(row, "data-cv-initial", initial.toLocaleUpperCase());
      mark(link, "data-cv-chat-link");
      const subtitle = row.querySelector("[data-thread-subtitle], [data-sidebar-item-description]");
      let preview = subtitle?.textContent?.trim() || t(kind === "chat" ? "conversationLabel" : kind === "project" ? "projectLabel" : "taskLabel");
      const selected = link.getAttribute("aria-current") === "page" || (link.getAttribute("href")?.startsWith("/c/") && new URL(link.href, location.origin).pathname === location.pathname);
      if (selected && kind === "chat") {
        const message = [...main.querySelectorAll(MESSAGE)].at(-1);
        const body = message?.querySelector('[data-markdown-text-style="assistant-message"], [data-response-body]') || message;
        const latest = body?.textContent?.replace(/\s+/g, " ").trim();
        if (latest) preview = Array.from(latest).slice(0, 100).join("");
      }
      mark(link, "data-cv-preview", preview);
      const visible = (category === "all" || kind === category) && (!needle || fold(title).includes(needle));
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
      if (message.closest(DIALOG)) continue;
      const role = message.matches(USER_MESSAGE) ? "user" : "assistant";
      mark(message, "data-cv-message", role);
      const turn = message.closest('[data-testid^="conversation-turn-"], article[data-turn]');
      if (turn && main.contains(turn) && turn !== message) mark(turn, "data-cv-turn", role);
      for (const action of (turn || message).querySelectorAll('.native-actions, [data-message-actions], button[data-testid="copy-turn-action-button"], button[data-testid="good-response-turn-action-button"]')) {
        const group = action.tagName === "BUTTON" ? action.parentElement : action;
        if (group && !group.querySelector(MESSAGE) && !group.querySelector(EDITOR)) mark(group, "data-cv-message-actions");
      }
      const workTurn = message.closest("[data-virtualized-turn]");
      if (workTurn) mark(workTurn, "data-cv-virtual-turn");
      if (message.matches("[data-chatgpt-assistant-response]")) {
        const body = message.querySelector("[data-response-body]");
        if (body) mark(body, "data-cv-response-body");
      }
    }
    for (const form of main.querySelectorAll('form[data-chatgpt-composer], form[data-thread-find-composer]')) {
      if (!form.closest(DIALOG)) mark(form, "data-cv-composer");
    }
    const editor = pageEditor(main);
    const form = editor?.closest("form");
    if (form) {
      mark(form, "data-cv-composer");
      const container = form.parentElement;
      if (container !== main && !container.closest(DIALOG) && !container.querySelector(MESSAGE) && !container.querySelector(DIALOG)) mark(container, "data-cv-composer-container");
      if (!form.closest('[data-home-feed-composer], [role="dialog"]')) {
        let dock = container;
        for (let depth = 0; depth < 6; depth++) {
          const parent = dock.parentElement;
          if (!parent || parent === main || parent.tagName !== "DIV" || parent.matches('[data-app-shell-main-pane], [data-app-shell-focus-area], [role="main"]') || parent.querySelector(MESSAGE) || parent.querySelectorAll(EDITOR).length !== 1) break;
          dock = parent;
        }
        if (dock !== main && !dock.querySelector(MESSAGE)) {
          mark(dock, "data-cv-composer-dock");
          for (let node = form.parentElement; node && node !== dock; node = node.parentElement) mark(node, "data-cv-composer-chain");
        }
      }
      for (const footer of form.querySelectorAll("[data-composer-footer-responsive]")) {
        const cell = [...footer.children].find(child => child.querySelector("[data-composer-input]") || child.contains(editor));
        if (cell) mark(cell, "data-cv-composer-input-cell");
      }
    }
    if (editor) {
      mark(editor, "data-cv-editor");
      updateEditorPlaceholder(editor);
      mark(editor, "data-cv-placeholder", t("composerPlaceholder"));
      mark(editor, "aria-label", t("composerPlaceholder"));
      if (editor.tagName === "TEXTAREA" || editor.hasAttribute("placeholder")) mark(editor, "placeholder", t("composerPlaceholder"));
    }
    for (const nativeHeader of main.querySelectorAll('[data-app-shell-titlebar], #page-header, #conversation-header, :scope > header')) mark(nativeHeader, "data-cv-native-header");
    for (const content of main.querySelectorAll("[data-thread-user-message-navigation-content], [data-request-input-activity-root]")) mark(content, "data-cv-thread-content");
    for (const scroll of main.querySelectorAll("[data-app-action-timeline-scroll]")) mark(scroll, "data-cv-thread-scroll");
    for (const footer of main.querySelectorAll('[data-thread-scroll-footer="true"]')) {
      mark(footer, "data-cv-thread-footer");
      if (footer.parentElement !== main) mark(footer.parentElement, "data-cv-thread-footer-overlay");
    }
    for (const disclaimer of main.querySelectorAll('[class*="thread-composer-disclaimer-visibility"]')) {
      if (disclaimer.classList.contains("[visibility:var(--thread-composer-disclaimer-visibility,inherit)]")) mark(disclaimer, "data-cv-native-disclaimer");
    }
    for (const panel of main.querySelectorAll('[data-summary-panel-variant="summary"], [data-thread-summary-panel-toggle="true"]')) mark(panel, "data-cv-native-summary");
    for (const actions of main.querySelectorAll(".turn-action-controls")) mark(actions, "data-cv-message-actions");
    for (const disclosure of main.querySelectorAll("[data-turn-disclosure-button]")) {
      const parent = disclosure.parentElement;
      mark(parent && !parent.matches(MESSAGE) && !parent.querySelector(MESSAGE) ? parent : disclosure, "data-cv-native-thoughts");
    }
    for (const activity of main.querySelectorAll('[data-response-starting][role="status"]')) mark(activity, "data-cv-message-status");
    const home = [...main.querySelectorAll("[data-home-feed-composer]")].find(node => !node.closest(DIALOG));
    if (home) {
      mark(home, "data-cv-home");
      for (const heading of main.querySelectorAll("h1")) {
        if (!heading.closest('[data-cv-message], [role="dialog"]')) mark(heading, "data-cv-home-heading");
      }
      const viewport = home.closest('[role="main"]');
      // Only flatten the verified home chain when it contains a single editor.
      // Dialogs and surfaces with simultaneous editors are not home-docked.
      if (viewport && viewport !== main && main.contains(viewport) && viewport.querySelectorAll(EDITOR).length === 1 && !home.closest('[role="dialog"]')) {
        mark(viewport, "data-cv-home-viewport");
        let child = home;
        for (let parent = home.parentElement; parent && parent !== viewport; parent = parent.parentElement) {
          if (parent.tagName !== "DIV") break;
          mark(parent, "data-cv-home-chain");
          for (const sibling of parent.children) {
            if (sibling !== child && sibling.querySelector("h1") && !sibling.querySelector(`${EDITOR}, [role="dialog"]`)) mark(sibling, "data-cv-home-welcome");
          }
          child = parent;
        }
      }
    }
    // Detached native nodes should not be retained during long SPA sessions.
    for (const node of tracked.keys()) if (!node.isConnected) tracked.delete(node);
    for (const node of owned) if (!node.isConnected) owned.delete(node);
  }

  function updateEditorPlaceholder(editor) {
    const text = editor.tagName === "TEXTAREA" ? editor.value : editor.textContent;
    mark(editor, "data-cv-editor-empty", String(!text?.trim() && !editor.querySelector("img,video,canvas")));
  }

  function appearance() {
    mark(root, "data-cv-theme", settings.colorScheme === "system" ? (darkQuery.matches ? "dark" : "light") : settings.colorScheme);
    mark(root, "data-cv-controls", String(settings.nativeControls));
    const name = header?.querySelector(".cv-contact-name");
    if (name && name.textContent !== settings.contactName) name.textContent = settings.contactName;
    for (const control of document.querySelectorAll('[data-cv-owned] .cv-native-toggle')) {
      const label = t(settings.nativeControls ? "hideNative" : "showNative");
      control.title = label;
      control.setAttribute("aria-label", label);
      control.setAttribute("aria-pressed", String(settings.nativeControls));
      const text = control.querySelector(".cv-menu-label");
      if (text && text.textContent !== label) text.textContent = label;
    }
    const sidebarToggle = header?.querySelector(".cv-sidebar-toggle");
    if (sidebarToggle) sidebarToggle.hidden = !sidebar && !document.querySelector('[data-testid="open-sidebar-button"], button[aria-label="Toggle sidebar"], button[aria-label="Alternar barra lateral"], button[aria-label="Open sidebar"], button[aria-label="Abrir barra lateral"]');
  }

  function updateTab() {
    if (root.getAttribute("data-cv-active") !== "true") { restoreTab(); return; }
    if (!tabState) {
      tabState = {title: document.title, appliedTitle: null, icons: new Map(), extraIcon: null};
      headObserver.observe(document.head, {childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["href", "rel", "type", "sizes"]});
    }
    if (document.title !== tabState.appliedTitle) tabState.title = document.title;
    if (document.title !== TAB_TITLE) document.title = TAB_TITLE;
    tabState.appliedTitle = TAB_TITLE;
    const iconURL = browser.runtime.getURL(TAB_ICON);
    const icons = [...document.head.querySelectorAll('link[rel~="icon"]')].filter((link) => link !== tabState.extraIcon);
    const applied = {href: iconURL, type: "image/webp", sizes: "any"};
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
      link.type = "image/webp";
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
    const iconURL = browser.runtime.getURL(TAB_ICON);
    const applied = {href: iconURL, type: "image/webp", sizes: "any"};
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
    closeMenu();
    restoreAll();
    for (const node of owned) node.remove();
    owned.clear();
    main = sidebar = sidebarPanel = header = sidebarTools = searchInput = searchStatus = backdrop = filters = classicRail = null;
    query = "";
    category = "all";
  }

  function refresh() {
    timer = null;
    if (suspended || !settings.enabled) { deactivate(); return; }
    const editor = pageEditor(document);
    const nextMain = editor?.closest("main") || document.querySelector("main[data-app-shell-main-surface]") || document.querySelector("main");
    // Unknown/login/app-only surfaces remain native. A recognized editor or
    // conversation message is required before any page-wide styling activates.
    if (!nextMain || (!pageEditor(nextMain) && ![...nextMain.querySelectorAll(MESSAGE)].some(node => !node.closest(DIALOG)))) { deactivate(); return; }
    if (main && main !== nextMain) deactivate();
    main = nextMain;
    mark(main, "data-cv-main");
    mark(root, "data-cv-active", "true");
    const nextSidebar = document.querySelector("#app-shell-sidebar") || document.querySelector("#history") || document.querySelector('[data-testid="sidebar"]');
    if (sidebar !== nextSidebar) {
      setSidebar(false, false);
      sidebarTools?.remove();
      classicRail?.remove();
      classicRail = null;
      sidebarTools = null;
      sidebar = nextSidebar;
      sidebarPanel = sidebar?.closest("aside[data-app-shell-left-panel-appearance], aside") || sidebar;
    }
    if (sidebar) {
      mark(sidebar, "data-cv-sidebar");
      mark(sidebarPanel, "data-cv-sidebar-panel");
      decorateNavigation();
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
      // Native rename actions can update only a text node. React to sidebar
      // text without rescanning the transcript on every streamed token.
      if (sidebar?.contains(target) && ["characterData", "childList"].includes(record.type)) { schedule(); break; }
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
        observer.observe(document.body, {childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ["data-message-author-role", "data-user-message-bubble", "data-chatgpt-assistant-response", "data-testid", "data-composer-placement", "data-app-shell-main-surface", "data-app-shell-sidebar-open"]});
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
    if (activeMenu && !activeMenu.menu.parentElement.contains(event.target)) closeMenu();
    if (narrowQuery.matches && sidebar?.contains(event.target) && event.target.closest("a[href]")) setSidebar(false, false);
  });
  document.addEventListener("input", event => {
    const editor = event.target.closest?.("[data-cv-editor]");
    if (editor && main?.contains(editor)) updateEditorPlaceholder(editor);
  });
  document.addEventListener("keydown", (event) => {
    if (root.getAttribute("data-cv-sidebar-open") !== "true") return;
    if (event.key === "Escape") { event.preventDefault(); setSidebar(false); }
    if (event.key === "Tab" && sidebarPanel) {
      const nodes = [...sidebarPanel.querySelectorAll('a[href],button,input,select,textarea,[tabindex="0"]')].filter((node) => !node.disabled && node.tabIndex >= 0 && node.getClientRects().length && !node.closest("[data-cv-filtered], [inert]"));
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
