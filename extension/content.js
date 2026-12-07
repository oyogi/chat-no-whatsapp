/* SPDX-License-Identifier: MIT */
(() => {
  "use strict";
  // Content scripts run in Firefox's isolated world. The theme reads local
  // page metadata and native message menus only; it makes no network requests
  // and never reads authentication credentials.
  const api = globalThis.ChatVeilSettings;
  if (!api || globalThis.__chatveilController) return;
  globalThis.__chatveilController = true;

  let root = document.documentElement;
  const darkQuery = matchMedia("(prefers-color-scheme: dark)");
  const narrowQuery = matchMedia("(max-width: 768px)");
  const EDITOR = '[data-composer-markdown][contenteditable="true"], #prompt-textarea, textarea[data-id="root"]';
  // Work's conversation-role attributes belong to screen-reader headings.
  // The visible messages have distinct semantic containers instead.
  const USER_MESSAGE = '[data-message-author-role="user"], [data-user-message-bubble="true"]';
  const ASSISTANT_MESSAGE = '[data-message-author-role="assistant"], [data-chatgpt-assistant-response]';
  const MESSAGE = `${USER_MESSAGE}, ${ASSISTANT_MESSAGE}`;
  const TAB_TITLE = "ChatGPT";
  const TAB_ICON = "assets/combined-icon.svg";
  const DIALOG = '[role="dialog"], [role="alertdialog"]';
  const MAIN_SURFACE = "[data-app-shell-main-surface], main, [role=main]";
  const visibleSurface = node => node.isConnected && !node.closest(`${DIALOG}, [hidden], [aria-hidden="true"]`) &&
    node.getClientRects().length > 0 && getComputedStyle(node).visibility !== "hidden";
  const pageEditor = scope => {
    const editors = [...scope.querySelectorAll(EDITOR)].filter(node => !node.closest(DIALOG));
    return editors.find(visibleSurface) || editors.find(node => !node.closest('[hidden], [aria-hidden="true"]'));
  };
  const findSidebar = () => {
    const candidates = [document.querySelector("#app-shell-sidebar"), document.querySelector("#history"), document.querySelector('[data-testid="sidebar"]')].filter(Boolean);
    return candidates.find(visibleSurface) || candidates[0] || null;
  };
  const chatRoute = () => location.pathname === "/" || /^\/(?:c|g|project|p|local|work|chat)(?:\/|$)/.test(location.pathname);
  const blockedRoute = () => /^\/(?:auth|api|backend-api|login|logout)(?:\/|$)/.test(location.pathname);
  const hasConversation = node => Boolean(node && (pageEditor(node) || [...node.querySelectorAll(MESSAGE)].some(message => !message.closest(DIALOG))));
  function findMain() {
    const candidates = [...document.querySelectorAll(MAIN_SURFACE)].filter(visibleSurface);
    // A Work shell can contain another role=main. Decorate the outer shell,
    // and prefer the last visible conversation when routes overlap in the DOM.
    const outer = candidates.filter(node => !candidates.some(parent => parent !== node && parent.contains(node)));
    return outer.filter(hasConversation).at(-1) || outer.filter(node => node.hasAttribute("data-app-shell-main-surface")).at(-1) || outer.at(-1) || null;
  }
  const tracked = new Map();
  const owned = new Set();
  // Read original metadata locally; never persist message IDs, text or dates.
  const metadata = globalThis.ChatNoWhatsappMetadata;
  const timestamps = metadata?.createTimestampIndex(document);
  const pictures = metadata?.createAvatarAssignments(16);
  const clockRetries = new WeakMap();
  const menuTimes = new Map();
  const menuClockChecks = new WeakMap();
  let menuRead = null;
  const conversationActivity = new Map();
  const messageActionGroups = new Map();
  const composerStates = new WeakMap();
  const timeFormat = new Intl.DateTimeFormat(undefined, {hour: "2-digit", minute: "2-digit", hourCycle: "h23"});
  const dateFormat = new Intl.DateTimeFormat(undefined, {dateStyle: "medium", timeStyle: "short"});
  const TIME_ATTRIBUTES = ["data-created-at", "data-message-timestamp", "data-timestamp"];
  const ROW_TIME_ATTRIBUTES = ["data-updated-at", "data-last-message-at", ...TIME_ATTRIBUTES];
  const MESSAGE_IDS = ["data-message-id", "data-user-message-id", "data-accepted-prompt-id", "data-chatgpt-search-unit-key", "data-content-search-unit-key", "data-chatgpt-search-message-ids"];
  const ROW_ID_ATTRIBUTES = ["data-sidebar-archive-chatgpt-id", "data-app-action-sidebar-project-id", "data-sidebar-project-id", "data-sidebar-chatgpt-conversation-key", "data-app-action-sidebar-thread-id"];
  const UNREAD_ATTRIBUTES = ["data-unread-count", "data-sidebar-unread-count", "data-app-action-sidebar-thread-unread-count", "data-unread", "data-is-unread", "data-app-action-sidebar-thread-unread"];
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
  let nativeAction = null;
  let conversationSearch = null;
  let summaryVisible = false;
  let currentRoute = location.pathname;
  let emojiPicker = null;
  let backdrop = null;
  let timer = null;
  let clockRetryTimer = null;
  let calendarTimer = null;
  let activityTimer = null;
  let hasLocalUnread = false;
  let suspended = false;
  let observing = false;
  let tabState = null;
  let query = "";
  let category = "all";
  let storageRevision = 0;
  let themeLatched = false;
  let healthTimer = null;
  let observedHead = null;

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
    switchAppearance: "Switch light / dark appearance", searchConversations: "Search conversations",
    nativeTime: "Original timestamp: {time}", displayedMessage: "Message displayed in this conversation",
    insertEmoji: "Choose an emoji", emojiPicker: "Emoji", emojiFailed: "Place the cursor in the message and try again.",
    voiceChat: "Open ChatGPT voice mode", videoChat: "Open ChatGPT video",
    appMenu: "App and conversation list options", searchInConversation: "Search in this conversation",
    searchConversationHint: "Search messages already loaded in this conversation",
    previousMatch: "Previous match", nextMatch: "Next match", closeSearch: "Close search",
    searchResults: "{current} of {total}", noMatches: "No matches", lastMessage: "Go to latest message",
    typing: "typing…", yesterday: "Yesterday", unreadMessages: "Unread messages: {count}",
    unreadConversation: "New messages", scheduledConversation: "Scheduled conversation", messageMenu: "Message options"
  };
  const t = (key) => browser.i18n.getMessage(key) || fallback[key] || key;
  const sidebarDates = metadata?.createSidebarDateFormatter?.({locale: browser.i18n.getUILanguage?.(), yesterdayLabel: t("yesterday")});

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
    newChat: "M4 4h16v13H8l-4 3V4Zm8 3v7m-3-3.5h6",
    controls: "M4 7h10m4 0h2M4 17h2m4 0h10M14 4v6M8 14v6",
    folder: "M3 7h7l2 2h9v11H3V7Zm0 0V4h7l2 3",
    folderPlus: "M3 7h7l2 2h9v11H3V7Zm0 0V4h7l2 3M12 12v5m-2.5-2.5h5",
    share: "M12 16V3m-4 4 4-4 4 4M5 12v8h14v-8",
    document: "M6 3h8l4 4v14H6V3Zm8 0v5h4M9 12h6m-6 4h6",
    archive: "M3 4h18v4H3V4Zm2 4v12h14V8M9 12h6",
    edit: "m4 16 11-11 4 4L8 20H4v-4Zm9-9 4 4",
    trash: "M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7",
    download: "M12 3v12m-4-4 4 4 4-4M4 17v4h16v-4",
    copy: "M8 8h12v13H8V8ZM4 16H3V3h12v1",
    close: "m6 6 12 12M6 18 18 6",
    previous: "m6 15 6-6 6 6",
    next: "m6 9 6 6 6-6",
    restore: "M4 10a8 8 0 1 1 1 7M4 4v6h6",
    chat: "M5 4h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H8l-5 3V6a2 2 0 0 1 2-2ZM7 8h10M7 12h7",
    person: "M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0M4 21v-2a8 8 0 0 1 16 0v2",
    search: "M16 16l5 5M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0",
    more: "M12 5h.01M12 12h.01M12 19h.01",
    moon: "M20.4 14.2A8.5 8.5 0 0 1 9.8 3.6 8.5 8.5 0 1 0 20.4 14.2Z",
    attach: "M8 9v8a4 4 0 0 0 8 0V6a3 3 0 0 0-6 0v11a1 1 0 0 0 2 0V8",
    emoji: "M20 12a8 8 0 1 1-8-8h3a5 5 0 0 1 5 5v3Zm-12 2a5 5 0 0 0 8 0M8 9h.01M15 9h.01",
    phone: "M7 3H4a1 1 0 0 0-1 1c0 9 8 17 17 17a1 1 0 0 0 1-1v-3l-5-2-2 2a14 14 0 0 1-7-7l2-2-2-5Z",
    video: "M4 5h11v14H4V5Zm11 5 6-4v12l-6-4",
    send: "m3 3 18 9-18 9 4-9-4-9Zm4 9h14",
    checks: "m3 12 4 4 10-10m-5 10 9-10"
  };

  function icon(name) {
    const original = globalThis.ChatNoWhatsappIcons?.create(name);
    if (original) return original;
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    for (const [key, value] of Object.entries({viewBox: "0 0 24 24", width: "22", height: "22", fill: "none", stroke: "currentColor", "stroke-width": "1.7", "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true", focusable: "false"})) svg.setAttribute(key, value);
    if (name === "more") {
      // Solid, legible dots match the reference at normal browser zoom.
      for (const cy of [5, 12, 19]) {
        const dot = document.createElementNS(svg.namespaceURI, "circle");
        dot.setAttribute("cx", "12"); dot.setAttribute("cy", String(cy));
        dot.setAttribute("r", "1.8"); dot.setAttribute("fill", "currentColor"); dot.setAttribute("stroke", "none");
        svg.append(dot);
      }
    } else {
      const path = document.createElementNS(svg.namespaceURI, "path");
      path.setAttribute("d", paths[name]);
      svg.append(path);
    }
    return svg;
  }

  function button(name, label, action, className = "") {
    const node = element("button", `cv-icon-button ${className}`.trim());
    node.type = "button";
    node.title = label;
    node.setAttribute("aria-label", label);
    if (name) node.append(icon(name));
    node.addEventListener("click", action);
    return node;
  }

  function newChatLink() {
    const link = element("a", "cv-icon-button");
    link.href = "/";
    link.title = t("newChat");
    link.setAttribute("aria-label", t("newChat"));
    link.classList.add("cv-new-chat");
    link.append(icon("newChat"));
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

  function closeConversationSearch(returnFocus = false) {
    if (!conversationSearch) return;
    conversationSearch.panel.hidden = true;
    for (const node of main?.querySelectorAll("[data-cv-search-current]") || []) restoreAttribute(node, "data-cv-search-current");
    if (returnFocus) conversationSearch.trigger?.focus();
  }

  function updateConversationSearch(step = 0, scroll = true) {
    const state = conversationSearch;
    if (!state || state.panel.hidden) return;
    const needle = fold(state.input.value.trim());
    const previous = state.matches?.[state.index];
    state.matches = needle ? [...main.querySelectorAll(MESSAGE)].filter(node => !node.closest(DIALOG) && fold(nativeText(node, Infinity)).includes(needle)) : [];
    state.index = Math.max(0, state.matches.indexOf(previous));
    if (state.matches.length) state.index = (state.index + step + state.matches.length) % state.matches.length;
    const selected = state.matches[state.index];
    for (const node of main.querySelectorAll("[data-cv-search-current]")) if (node !== selected) restoreAttribute(node, "data-cv-search-current");
    if (selected) { mark(selected, "data-cv-search-current"); if (scroll) selected.scrollIntoView({block: "center"}); }
    state.count.textContent = !needle ? "" : selected ? t("searchResults").replace("{current}", String(state.index + 1)).replace("{total}", String(state.matches.length)) : t("noMatches");
    state.previous.disabled = state.next.disabled = !selected;
  }

  function openConversationSearch() {
    closeMenu(); closeEmoji();
    if (!conversationSearch?.panel.isConnected) {
      const panel = own(element("div", "cv-find-panel"));
      panel.setAttribute("role", "search");
      panel.setAttribute("aria-label", t("searchInConversation"));
      const input = element("input", "cv-find-input");
      input.type = "search"; input.placeholder = t("searchInConversation"); input.autocomplete = "off";
      input.setAttribute("aria-label", t("searchInConversation")); input.title = t("searchConversationHint");
      const count = element("span", "cv-find-count"); count.setAttribute("role", "status"); count.setAttribute("aria-live", "polite");
      const previous = button("previous", t("previousMatch"), () => updateConversationSearch(-1));
      const next = button("next", t("nextMatch"), () => updateConversationSearch(1));
      const close = button("close", t("closeSearch"), () => closeConversationSearch(true));
      panel.append(input, count, previous, next, close);
      header.append(panel);
      conversationSearch = {panel, input, count, previous, next, matches: [], index: 0, trigger: header.querySelector(".cv-conversation-search")};
      input.addEventListener("input", () => updateConversationSearch());
      panel.addEventListener("keydown", event => {
        if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); closeConversationSearch(true); }
        if (event.key === "Enter") { event.preventDefault(); updateConversationSearch(event.shiftKey ? -1 : 1); }
      });
    }
    conversationSearch.panel.hidden = false;
    updateConversationSearch(0, false);
    conversationSearch.input.focus();
    conversationSearch.input.select();
  }

  function closeMenu(returnFocus = false) {
    if (!activeMenu) return;
    const {menu, trigger, disposable} = activeMenu;
    menu.hidden = true;
    trigger.setAttribute("aria-expanded", "false");
    activeMenu = null;
    if (disposable) { menu.remove(); owned.delete(menu); }
    if (returnFocus && trigger.isConnected) trigger.focus();
  }

  function actionGlyph(label) {
    if (/search|pesquis|buscar/i.test(label)) return "search";
    if (/new project|novo projeto|criar projeto/i.test(label)) return "folderPlus";
    if (/options|opções|actions|ações|more|mais/i.test(label)) return "more";
    if (/project|projeto/i.test(label)) return "folder";
    if (/share|compartilh/i.test(label)) return "share";
    if (/summary|resumo|result|details|detalhes/i.test(label)) return "document";
    if (/modelo?|reasoning|racioc|settings|configura/i.test(label)) return "controls";
    if (/perfil|profile|conta|account/i.test(label)) return "person";
    if (/archive|arquivar/i.test(label)) return "archive";
    if (/rename|renomear|edit|editar/i.test(label)) return "edit";
    if (/delete|excluir|apagar/i.test(label)) return "trash";
    if (/download|baixar/i.test(label)) return "download";
    if (/copy|copiar/i.test(label)) return "copy";
    return null;
  }

  function nativeActionIcon(target) {
    const source = [...target.querySelectorAll("svg")].find(node => !node.closest("[data-cv-owned]"));
    if (!source) return null;
    const namespace = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(namespace, "svg");
    const allowed = new Set(["g", "path", "circle", "ellipse", "rect", "line", "polyline", "polygon"]);
    const attributes = new Set(["d", "x", "y", "x1", "x2", "y1", "y2", "cx", "cy", "r", "rx", "ry", "width", "height", "points", "transform", "fill-rule", "clip-rule", "stroke-width", "stroke-linecap", "stroke-linejoin", "stroke-dasharray", "stroke-dashoffset", "opacity"]);
    const seen = new Set();
    let remaining = 80;
    const copy = (node, depth = 0) => {
      if (!node || depth > 8 || --remaining < 0 || seen.has(node)) return null;
      seen.add(node);
      if (node.localName === "use") {
        const href = node.getAttribute("href") || node.getAttributeNS("http://www.w3.org/1999/xlink", "href");
        if (!href?.startsWith("#") || href.length > 160) return null;
        return copy(document.getElementById(href.slice(1)), depth + 1);
      }
      const tag = node.localName === "symbol" ? "g" : node.localName;
      if (!allowed.has(tag)) return null;
      const result = document.createElementNS(namespace, tag);
      for (const attribute of node.attributes) {
        if (attributes.has(attribute.name) && attribute.value.length <= 16000 && !/url\s*\(/i.test(attribute.value)) result.setAttribute(attribute.name, attribute.value);
      }
      for (const attribute of ["fill", "stroke"]) if (node.hasAttribute(attribute)) result.setAttribute(attribute, node.getAttribute(attribute) === "none" ? "none" : "currentColor");
      for (const child of node.children) { const geometry = copy(child, depth + 1); if (geometry) result.append(geometry); }
      return result;
    };
    // Copy geometry only: never listeners, styles, foreign objects, images or
    // external <use> resources, nor the theme's hidden-original-glyph marker.
    const style = getComputedStyle(source);
    for (const [key, value] of Object.entries({viewBox: source.getAttribute("viewBox") || "0 0 24 24", width: "24", height: "24", fill: style.fill === "none" ? "none" : "currentColor", "aria-hidden": "true", focusable: "false", "data-cv-native-action-icon": ""})) svg.setAttribute(key, value);
    if (style.stroke && style.stroke !== "none") { svg.setAttribute("stroke", "currentColor"); svg.setAttribute("stroke-width", source.getAttribute("stroke-width") || style.strokeWidth); }
    for (const child of source.children) { const geometry = copy(child); if (geometry) svg.append(geometry); }
    return svg.querySelector("path, circle, ellipse, rect, line, polyline, polygon") ? svg : null;
  }

  function nativeActions(scope, message = null) {
    const actions = [], seen = new Set(), labels = new Set();
    const add = (node, surface = false) => {
      const target = node?.matches('button, [role="button"]') ? node : node?.querySelector('button, [role="button"]');
      if (!target?.isConnected || target.closest('[data-cv-owned], [role="menu"], [role="listbox"], [role="dialog"], [role="alertdialog"]') || seen.has(target)) return;
      const label = target.getAttribute("aria-label") || target.getAttribute("title") ||
        target.getAttribute("aria-labelledby")?.split(/\s+/).map(id => document.getElementById(id)?.textContent || "").join(" ").trim() || nativeText(target);
      if (!label || labels.has(fold(label))) return;
      seen.add(target);
      labels.add(fold(label));
      const glyph = actionGlyph(label);
      actions.push({target, label, glyph, surface});
    };
    if (scope === "message" && message) {
      for (const group of messageActionGroups.get(message) || []) {
        for (const target of group.querySelectorAll('button, [role="button"]')) add(target);
      }
    } else if (scope === "app" && sidebar) {
      for (const target of sidebar.querySelectorAll('[data-initial-home-action="search"], [data-testid="search-history-button"], [data-app-action-sidebar-project-create], button[aria-label*="new project" i], button[aria-label*="novo projeto" i], button[aria-label*="sidebar options" i], button[aria-label*="project sidebar" i], button[aria-label^="Opções da barra lateral"]')) add(target);
      for (const target of sidebar.querySelectorAll('[data-sidebar-destination]')) if (!target.closest('[data-cv-rail]')) add(target);
      for (const target of sidebar.querySelectorAll('[data-testid="profile-button"], button[aria-label*="profile" i], button[aria-label*="perfil" i]')) if (!target.closest('[data-cv-rail]')) add(target);
    } else if (scope === "chat" && main) {
      for (const target of main.querySelectorAll('[data-cv-native-header] button, [data-cv-native-header] [role="button"]')) {
        const label = `${target.getAttribute("aria-label") || ""} ${nativeText(target)}`;
        if (/new chat|novo chat|sidebar|barra lateral|voice|voz|video|v[ií]deo|search|pesquis/i.test(label)) continue;
        add(target, target.hasAttribute("data-thread-summary-panel-toggle"));
      }
      for (const node of main.querySelectorAll('[data-composer-model-picker], [data-composer-navigation-target="reasoning"], [data-composer-expansion-control]')) add(node);
      const selected = [...sidebar?.querySelectorAll('[data-cv-chat-row]') || []].find(row =>
        [...row.querySelectorAll('a[href]')].some(link => { try { return new URL(link.href).pathname === location.pathname; } catch { return false; } })) ||
        sidebar?.querySelector('[data-app-action-sidebar-thread-active="true"], [data-app-action-sidebar-thread-selected="true"], [data-cv-chat-row][aria-current="page"], [data-cv-chat-row]:has([aria-current="page"])');
      if (!actions.some(action => /chat actions|ações do chat|conversation options/i.test(action.label))) {
        const control = selected?.querySelector('button[aria-label*="chat actions" i], button[aria-label="Ações do chat"], button[aria-label*="conversation options" i]');
        add(control);
      }
      const details = [...main.querySelectorAll('[data-cv-native-thoughts] [data-turn-disclosure-button], [data-turn-disclosure-button][data-cv-native-thoughts]')].at(-1);
      if (details) add(details, true);
    }
    return actions;
  }

  function nativeMenuTrigger(target) {
    return target?.getAttribute("aria-haspopup") === "menu" || Boolean(target?.getAttribute("commandfor") || target?.getAttribute("popovertarget"));
  }

  const nativeMenuSelector = '[role="menu"], [data-native-menu-surface]';
  const moreMessageActions = label => /mais ações|more actions|more options|mais opções/i.test(label);

  function menuVisible(node) {
    if (!node?.isConnected || node.hidden || node.closest('[data-cv-owned], [hidden], [aria-hidden="true"]')) return false;
    if (node.hasAttribute("popover") && !node.matches(":popover-open")) return false;
    return node.getAttribute("data-state") !== "closed" && node.getClientRects().length > 0 && getComputedStyle(node).visibility !== "hidden";
  }

  function linkedMenus(target) {
    const result = new Set();
    for (const id of [target.getAttribute("aria-controls"), target.getAttribute("commandfor"), target.getAttribute("popovertarget")]) {
      for (const value of (id || "").split(/\s+/)) {
        const node = value && document.getElementById(value);
        if (node) result.add(node.closest('[data-native-menu-surface]') || node.closest('[role="menu"]') || node);
      }
    }
    if (target.id) for (const menu of document.querySelectorAll(nativeMenuSelector)) {
      if ((menu.getAttribute("aria-labelledby") || "").split(/\s+/).includes(target.id) || menu.getAttribute("data-native-menu-surface") === target.id) result.add(menu.closest('[data-native-menu-surface]') || menu);
    }
    return [...result];
  }

  function menuTimestamp(menu) {
    for (const item of menu.querySelectorAll('time[datetime], [data-message-timestamp], [data-created-at], [data-message-created-at]')) {
      const date = parseTimestamp(item.getAttribute("datetime") || item.getAttribute("data-message-timestamp") || item.getAttribute("data-created-at") || item.getAttribute("data-message-created-at"));
      if (date) return {date, source: "native-menu"};
    }
    const values = new Map();
    // Timestamp rows can contain multiple nested spans, and some releases use
    // an enabled menu item rather than a disabled label. Read the whole row.
    for (const item of menu.querySelectorAll('[role="menuitem"], [data-menu-row-content], time, div, span')) {
      if (item.querySelector('[role="menuitem"], [role="menu"], [role="menuitemradio"], [role="menuitemcheckbox"]')) continue;
      for (const label of [item.getAttribute("aria-label"), item.getAttribute("title"), item.textContent]) {
        const stamp = metadata?.parseMenuClock(label);
        if (stamp) values.set(stamp.display, stamp);
      }
    }
    return values.size === 1 ? values.values().next().value : null;
  }

  function messageMenuIds(message) {
    const ids = new Set();
    for (const attribute of MESSAGE_IDS) for (const value of (message.closest(`[${attribute}]`)?.getAttribute(attribute) || "").split(/[\s,]+/)) if (value) ids.add(value);
    // Work also puts the exact selection identity inside the response body.
    const selection = [...message.querySelectorAll('[data-chatgpt-selection-message-id]')].filter(node => node.closest(MESSAGE) === message);
    const exact = new Set(selection.map(node => node.getAttribute("data-chatgpt-selection-message-id")).filter(Boolean));
    if (exact.size === 1) ids.add([...exact][0]);
    return [...ids];
  }

  function rememberMenuTime(message, target, candidates = [], passive = false) {
    if (!message?.isConnected || !main?.contains(message)) return;
    const role = message.matches(USER_MESSAGE) ? "user" : "assistant";
    const key = messageKey(message, role);
    if (!key) return;
    let stamp = candidates.map(menuTimestamp).find(Boolean);
    if (!stamp && passive && !menuTimes.has(key)) {
      const checked = menuClockChecks.get(target);
      const now = performance.now();
      if (checked?.key === key && now - checked.at < 3000) return;
      menuClockChecks.set(target, {key, at: now});
      const date = timestamps?.messageAt?.(target, {ids: messageMenuIds(message), role});
      const group = (messageActionGroups.get(message) || []).find(node => node.contains(target));
      stamp = date ? {date, source: "native-menu"} : metadata?.menuClockAt(target, group);
    }
    if (!stamp) return;
    const previous = menuTimes.get(key);
    if (previous?.display === stamp.display && previous?.date?.getTime() === stamp.date?.getTime()) return;
    if (menuTimes.size >= 2000) menuTimes.delete(menuTimes.keys().next().value);
    menuTimes.set(key, stamp);
    schedule();
  }

  function openState(target) {
    return target.getAttribute("aria-expanded") === "true" || target.getAttribute("data-state") === "open" || linkedMenus(target).some(menuVisible);
  }

  function activateNative(target) {
    if (!nativeMenuTrigger(target)) { target.click(); return; }
    if (target.hasAttribute("commandfor") || target.hasAttribute("popovertarget")) {
      target.click();
      const popup = document.getElementById(target.getAttribute("commandfor") || target.getAttribute("popovertarget"));
      // Native command buttons normally toggle their top-layer popover via
      // click. Fall back to its public Popover API if the command was ignored.
      requestAnimationFrame(() => {
        if (nativeAction?.target !== target || !popup?.isConnected || openState(target) || !popup.hasAttribute("popover")) return;
        try { popup.showPopover({source: target}); } catch { /* Native control may be unavailable. */ }
      });
      return;
    }
    // Radix opens on primary pointerdown. Dispatch that first; if not consumed
    // and no menu opened, use its keyboard contract rather than a second toggle.
    const consumed = !target.dispatchEvent(new PointerEvent("pointerdown", {button: 0, buttons: 1, pointerId: 1, pointerType: "mouse", isPrimary: true, bubbles: true, composed: true, cancelable: true}));
    if (consumed || openState(target)) return;
    const keyed = !target.dispatchEvent(new KeyboardEvent("keydown", {key: "ArrowDown", code: "ArrowDown", bubbles: true, composed: true, cancelable: true}));
    if (!keyed && !openState(target)) target.click();
  }

  function stopMenuRead() {
    if (!menuRead) return;
    menuRead.observer.disconnect();
    clearTimeout(menuRead.timer);
    menuRead = null;
  }

  function watchMessageMenu(message, target) {
    stopMenuRead();
    const role = message.matches(USER_MESSAGE) ? "user" : "assistant";
    const key = messageKey(message, role);
    const route = location.pathname;
    const before = new Set([...document.querySelectorAll(nativeMenuSelector)].filter(menuVisible));
    const state = {observer: null, timer: null};
    const inspect = () => {
      if (menuRead !== state) return;
      if (location.pathname !== route || !message.isConnected || messageKey(message, role) !== key) { stopMenuRead(); return; }
      const linked = linkedMenus(target).filter(menuVisible);
      const fresh = [...document.querySelectorAll(nativeMenuSelector)].filter(node => menuVisible(node) && !before.has(node));
      const outer = fresh.filter(node => !fresh.some(parent => parent !== node && parent.contains(node)));
      const menus = linked.length ? linked : outer.length === 1 && openState(target) ? outer : [];
      if (menus.length) rememberMenuTime(message, target, menus);
    };
    state.observer = new MutationObserver(inspect);
    state.observer.observe(document.body, {subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["aria-expanded", "aria-controls", "aria-labelledby", "data-state", "hidden", "title", "aria-label", "datetime"]});
    menuRead = state;
    state.timer = setTimeout(() => { if (menuRead === state) stopMenuRead(); }, 8000);
    requestAnimationFrame(inspect);
  }

  function clearNativeAction(returnFocus = false) {
    if (!nativeAction) return;
    const state = nativeAction;
    nativeAction = null;
    state.observer?.disconnect();
    clearTimeout(state.timer);
    for (const node of state.hosts) restoreAttribute(node, "data-cv-action-host");
    restoreAttribute(state.target, "data-cv-action-anchor");
    state.style?.remove();
    owned.delete(state.style);
    const focused = document.activeElement;
    if (returnFocus && state.returnFocus?.isConnected &&
        (focused === document.body || focused === state.target || !focused?.isConnected)) state.returnFocus.focus();
  }

  function invokeNative(action, origin, message = null) {
    const {target, surface} = action;
    if (!target.isConnected || target.disabled || target.getAttribute("aria-disabled") === "true") return;
    const bounds = origin.getBoundingClientRect();
    const returnFocus = activeMenu?.trigger || origin.closest(".cv-menu-wrapper")?.querySelector(".cv-menu-toggle") || origin;
    closeMenu();
    clearNativeAction();
    if (message && nativeMenuTrigger(target) && moreMessageActions(action.label)) watchMessageMenu(message, target);
    if (surface) {
      // Keep native panels in their original DOM and reveal only the requested
      // surface, without enabling every ChatGPT control.
      if (target.hasAttribute("data-thread-summary-panel-toggle")) summaryVisible = true;
      const panels = target.hasAttribute("data-thread-summary-panel-toggle")
        ? [...main.querySelectorAll('[data-summary-panel-variant="summary"]')]
        : [target.closest("[data-cv-native-thoughts]")].filter(Boolean);
      let alreadyOpen = false;
      for (const panel of panels) {
        mark(panel, "data-cv-surface-visible", "true");
        if (panel !== target && panel.getClientRects().length && target.hasAttribute("data-thread-summary-panel-toggle")) alreadyOpen = true;
      }
      if (alreadyOpen) return;
    }
    const hosts = [];
    for (let parent = target.parentElement; parent && parent !== document.body; parent = parent.parentElement) {
      if (getComputedStyle(parent).display === "none") hosts.push(parent);
    }
    const hidden = hosts.length > 0 || getComputedStyle(target).display === "none" || nativeMenuTrigger(target);
    if (!hidden) {
      activateNative(target);
      queueMicrotask(() => {
        // Copy-like actions leave focus behind when their proxy disappears.
        // Respect native popups or editors that deliberately took that focus.
        const focused = document.activeElement;
        if (returnFocus?.isConnected && (focused === document.body || !focused?.isConnected)) returnFocus.focus({preventScroll: true});
      });
      return;
    }
    const style = own(element("style"));
    // A temporary measurable anchor makes native popovers open at the clicked
    // menu item. Original controls are never cloned, moved or reimplemented.
    style.textContent = `html[data-cv-active="true"] :is([data-cv-action-host],[data-cv-action-anchor]){--cv-action-x:${Math.round(bounds.left)}px;--cv-action-y:${Math.round(bounds.top)}px;--cv-action-w:${Math.round(bounds.width)}px;--cv-action-h:${Math.round(bounds.height)}px}`;
    document.head.append(style);
    for (const host of hosts) mark(host, "data-cv-action-host");
    mark(target, "data-cv-action-anchor");
    const beforeMenus = new Set([...document.querySelectorAll(nativeMenuSelector)].filter(menuVisible));
    const state = {target, hosts, style, returnFocus, seenOpen: false, observer: null, timer: null};
    nativeAction = state;
    const update = () => {
      if (nativeAction !== state) return;
      if (!target.isConnected) { clearNativeAction(); return; }
      const linked = linkedMenus(target).filter(menuVisible);
      const opened = [...document.querySelectorAll(nativeMenuSelector)].filter(node => menuVisible(node) && !beforeMenus.has(node));
      const open = openState(target) || linked.length > 0 || opened.length > 0 ||
        (!nativeMenuTrigger(target) && [...document.querySelectorAll('[role="listbox"], [role="dialog"], [data-popover-content], [data-dropdown-overlay]')].some(node => !node.closest('[data-cv-owned]') && !node.hidden && node.getClientRects().length > 0));
      if (open) { state.seenOpen = true; clearTimeout(state.timer); }
      else if (state.seenOpen) clearNativeAction(true);
    };
    state.observer = new MutationObserver(update);
    state.observer.observe(document.body, {subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["aria-expanded", "data-state", "hidden"]});
    activateNative(target);
    requestAnimationFrame(update);
    // Copy and similar actions open no surface. Their temporary positioning
    // must not linger until another click or retain a disconnected action bar.
    state.timer = setTimeout(() => { if (nativeAction === state && !state.seenOpen) clearNativeAction(true); }, 1500);
  }

  const menuItemActions = new WeakMap();

  function setMenuItemLabel(item, label) {
    if (item.title !== label) item.title = label;
    if (item.getAttribute("aria-label") !== label) item.setAttribute("aria-label", label);
    const text = item.querySelector(":scope > .cv-menu-label");
    if (text && text.textContent !== label) text.textContent = label;
  }

  function syncMenuActions() {
    if (!activeMenu?.scope) return;
    const {menu, scope, message} = activeMenu;
    const actions = nativeActions(scope, message);
    const focused = document.activeElement;
    const items = [...menu.querySelectorAll("button")];
    for (const item of items) {
      const binding = menuItemActions.get(item);
      if (!binding) continue;
      const current = actions.find(action => action.target === binding.target) ||
        actions.find(action => action.label === binding.label && action.glyph === binding.glyph);
      item.disabled = !current || current.target.disabled || current.target.getAttribute("aria-disabled") === "true";
      if (!current) continue;
      if (current.label !== binding.label || current.glyph !== binding.glyph || current.target !== binding.target) {
        setMenuItemLabel(item, current.label);
        const glyph = nativeActionIcon(current.target) || (current.glyph ? icon(current.glyph) : null);
        const previous = item.querySelector(":scope > svg");
        if (glyph) { if (previous) previous.replaceWith(glyph); else item.prepend(glyph); }
        else previous?.remove();
      }
      Object.assign(binding, current);
    }
    const toggle = menu.querySelector(".cv-native-toggle");
    if (toggle) setMenuItemLabel(toggle, t(settings.nativeControls ? "hideNative" : "showNative"));
    // Keep the current item and its focus for ordinary updates. If it becomes
    // unavailable, move within this menu only; never pull focus from the page.
    if (items.includes(focused) && focused.disabled && (document.activeElement === focused || document.activeElement === document.body)) {
      const index = items.indexOf(focused);
      const next = items.slice(index + 1).find(item => !item.disabled) || items.slice(0, index).reverse().find(item => !item.disabled);
      (next || menu).focus({preventScroll: true});
    }
  }

  function populateMenu(menu, scope, message = null) {
    menu.replaceChildren();
    for (const action of nativeActions(scope, message)) {
      const binding = {...action};
      const item = button(null, action.label, () => {
        // React may replace the original button while this menu is open.
        // Resolve the same labelled action in its current scope at click time.
        const current = nativeActions(scope, message).find(candidate => candidate.label === binding.label && candidate.glyph === binding.glyph);
        if (!current || current.target.disabled || current.target.getAttribute("aria-disabled") === "true") { closeMenu(true); return; }
        invokeNative(current, item, message);
      }, "cv-native-action");
      const glyph = nativeActionIcon(action.target) || (action.glyph ? icon(action.glyph) : null);
      if (glyph) item.append(glyph);
      item.disabled = action.target.disabled || action.target.getAttribute("aria-disabled") === "true";
      item.setAttribute("role", "menuitem");
      item.append(element("span", "cv-menu-label", action.label));
      menuItemActions.set(item, binding);
      menu.append(item);
    }
    const add = (glyph, label, action, className = "") => {
      const item = button(glyph, t(label), () => action(item), className);
      item.setAttribute("role", "menuitem");
      item.append(element("span", "cv-menu-label", t(label)));
      menu.append(item);
    };
    if (scope === "app") {
      if (menu.children.length) { const separator = element("hr", "cv-menu-separator"); separator.setAttribute("role", "separator"); menu.append(separator); }
      add("controls", settings.nativeControls ? "hideNative" : "showNative", item => { updateSettings({nativeControls: !settings.nativeControls}, item); closeMenu(true); }, "cv-native-toggle");
      add("moon", "switchAppearance", item => { updateSettings({colorScheme: root.getAttribute("data-cv-theme") === "dark" ? "light" : "dark"}, item); closeMenu(true); });
      add("restore", "restoreChatGPT", item => { updateSettings({enabled: false}, item); closeMenu(true); });
    } else if (scope === "chat" && !menu.children.length) {
      add("search", "searchInConversation", () => { closeMenu(); openConversationSearch(); });
      add("next", "lastMessage", () => { closeMenu(true); [...main.querySelectorAll(MESSAGE)].at(-1)?.scrollIntoView({block: "center", behavior: "smooth"}); });
    }
  }

  function openMessageMenu(message, trigger) {
    const wasOpen = activeMenu?.trigger === trigger;
    closeMenu(); clearNativeAction(); closeEmoji();
    if (wasOpen || !message.isConnected) return;
    const original = nativeActions("message", message).find(action => nativeMenuTrigger(action.target) && moreMessageActions(action.label));
    if (original) { invokeNative(original, trigger, message); return; }
    const menu = own(element("div", "cv-menu cv-message-menu"));
    menu.setAttribute("role", "menu");
    menu.tabIndex = -1;
    menu.setAttribute("aria-label", t("messageMenu"));
    populateMenu(menu, "message", message);
    if (!menu.children.length) { owned.delete(menu); return; }
    document.body.append(menu);
    const bounds = trigger.getBoundingClientRect();
    const size = menu.getBoundingClientRect();
    menu.style.left = `${Math.max(8, Math.min(bounds.right - size.width, innerWidth - size.width - 8))}px`;
    const below = bounds.bottom + 4;
    const above = bounds.top - size.height - 4;
    menu.style.top = `${Math.max(8, Math.min(below + size.height <= innerHeight - 8 ? below : above, innerHeight - size.height - 8))}px`;
    trigger.setAttribute("aria-expanded", "true");
    activeMenu = {menu, trigger, message, scope: "message", anchorBounds: bounds, disposable: true};
    menu.addEventListener("keydown", event => {
      if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); closeMenu(true); return; }
      if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
      event.preventDefault();
      const items = [...menu.querySelectorAll("button:not(:disabled)")];
      const index = items.indexOf(document.activeElement);
      const next = event.key === "Home" ? 0 : event.key === "End" ? items.length - 1 :
        index < 0 ? (event.key === "ArrowDown" ? 0 : items.length - 1) :
        (index + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
      items[next]?.focus();
    });
    menu.addEventListener("focusout", event => {
      if (event.relatedTarget && (menu.contains(event.relatedTarget) || event.relatedTarget === trigger)) return;
      queueMicrotask(() => {
        if (activeMenu?.menu === menu && !menu.contains(document.activeElement) && document.activeElement !== trigger) closeMenu();
      });
    });
    (menu.querySelector("button:not(:disabled)") || menu).focus();
  }

  function decorateMessageMenus() {
    messageActionGroups.clear();
    const groups = new Set();
    const candidates = main.querySelectorAll('.native-actions, [data-message-actions], .turn-action-controls, button[data-testid="copy-turn-action-button"], button[data-testid="good-response-turn-action-button"]');
    for (const candidate of candidates) {
      const group = candidate.tagName === "BUTTON" ? candidate.parentElement : candidate;
      if (!group || groups.has(group) || group.closest('[data-cv-owned], [role="dialog"], [role="menu"]') || group.querySelector(`${MESSAGE}, ${EDITOR}`)) continue;
      const controls = [...group.querySelectorAll('button, [role="button"]')].filter(control => !control.closest('[data-cv-owned], [role="menu"], [role="dialog"]'));
      if (!controls.length) continue;
      let message = group.closest(MESSAGE);
      const boundary = group.closest('[data-virtualized-turn], [data-testid^="conversation-turn-"], article[data-turn]') || main;
      for (let host = group.parentElement, depth = 0; !message && host && depth < 16; host = host.parentElement, depth++) {
        const preceding = [...host.querySelectorAll(MESSAGE)].filter(node =>
          !node.closest(DIALOG) && (node.compareDocumentPosition(group) & Node.DOCUMENT_POSITION_FOLLOWING));
        message = preceding.at(-1);
        if (host === boundary) break;
      }
      if (!message || !main.contains(message)) continue;
      const list = messageActionGroups.get(message) || [];
      list.push(group);
      messageActionGroups.set(message, list);
      // Keep unlabelled native controls accessible instead of hiding an action
      // that cannot be represented by an understandable menu item.
      const represented = nativeActions("message", message).map(action => action.target);
      if (controls.every(control => represented.includes(control))) {
        mark(group, "data-cv-message-actions");
        mark(group, "data-cv-actions-collapsed", "true");
        groups.add(group);
      }
    }
    for (const previous of main.querySelectorAll('[data-cv-actions-collapsed]')) if (!groups.has(previous)) restoreAttribute(previous, "data-cv-actions-collapsed");
    for (const message of main.querySelectorAll(MESSAGE)) {
      if (message.closest(DIALOG)) continue;
      let trigger = message.querySelector(":scope > .cv-message-menu-button");
      const actions = nativeActions("message", message);
      for (const action of actions) if (nativeMenuTrigger(action.target) && moreMessageActions(action.label)) rememberMenuTime(message, action.target, linkedMenus(action.target).filter(menuVisible), true);
      const available = actions.length > 0;
      if (available && !trigger) {
        trigger = own(button("rowMenu", t("messageMenu"), () => openMessageMenu(message, trigger), "cv-message-menu-button"));
        trigger.setAttribute("aria-haspopup", "menu");
        trigger.setAttribute("aria-expanded", "false");
        message.append(trigger);
      } else if (!available && trigger) {
        if (activeMenu?.trigger === trigger) closeMenu();
        trigger.remove(); owned.delete(trigger);
      }
    }
    if (activeMenu?.message && !activeMenu.message.isConnected) closeMenu();
  }

  function menuButton(scope = "app") {
    const wrapper = element("div", "cv-menu-wrapper");
    const menu = element("div", "cv-menu");
    menu.hidden = true;
    menu.setAttribute("role", "menu");
    menu.tabIndex = -1;
    menu.setAttribute("aria-label", t(scope === "app" ? "appMenu" : "conversationMenu"));
    wrapper.setAttribute("data-cv-menu-scope", scope);
    const trigger = button("more", t(scope === "app" ? "appMenu" : "conversationMenu"), () => {
      const open = menu.hidden;
      closeMenu();
      clearNativeAction();
      if (!open) return;
      populateMenu(menu, scope);
      menu.hidden = false;
      trigger.setAttribute("aria-expanded", "true");
      activeMenu = {menu, trigger, scope};
      (menu.querySelector("button:not(:disabled)") || menu).focus();
    }, "cv-menu-toggle");
    trigger.setAttribute("aria-haspopup", "menu");
    trigger.setAttribute("aria-expanded", "false");
    wrapper.addEventListener("keydown", event => {
      if (event.key === "Escape" && !menu.hidden) { event.preventDefault(); event.stopPropagation(); closeMenu(true); }
      if (menu.hidden || !["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
      event.preventDefault();
      const buttons = [...menu.querySelectorAll("button:not(:disabled)")];
      const index = buttons.indexOf(document.activeElement);
      const next = event.key === "Home" ? 0 : event.key === "End" ? buttons.length - 1 :
        index < 0 ? (event.key === "ArrowDown" ? 0 : buttons.length - 1) :
        (index + (event.key === "ArrowDown" ? 1 : -1) + buttons.length) % buttons.length;
      buttons[next]?.focus();
    });
    wrapper.addEventListener("focusout", event => {
      // Native pointer focus passes through BODY between focusout and focusin.
      // A click on a later menu item must not close the menu before click fires.
      if (event.relatedTarget && wrapper.contains(event.relatedTarget)) return;
      queueMicrotask(() => { if (activeMenu?.menu === menu && !wrapper.contains(document.activeElement)) closeMenu(); });
    });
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
      if (home) replaceGlyph(home, "chat");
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
      bottom.append(button("moon", t("switchAppearance"), event => updateSettings({colorScheme: root.getAttribute("data-cv-theme") === "dark" ? "light" : "dark"}, event.currentTarget)));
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
    const contact = element("div", "cv-contact");
    contact.append(element("strong", "cv-contact-name", settings.contactName));
    const actions = element("div", "cv-header-actions");
    actions.append(button("search", t("searchInConversation"), openConversationSearch, "cv-conversation-search"), menuButton("chat"));
    header.append(toggle, avatar, contact, actions);
    main.prepend(header);
  }

  function createSidebarTools() {
    // Work's sidebar contains a navigation rail. Place additions inside its
    // navigation root rather than moving/replacing the React-owned rail.
    const target = sidebar.querySelector("[data-sidebar-navigation-root]") || sidebar;
    sidebarTools = own(element("div", "cv-sidebar-tools"));
    const heading = element("div", "cv-sidebar-heading");
    const title = element("h2", "", "WhatsApp");
    title.title = "ChatGPT · ChatNoWhatsapp";
    heading.append(title);
    const actions = element("div", "cv-header-actions");
    actions.append(menuButton("app"), newChatLink(), button("close", t("closeSidebar"), () => setSidebar(false), "cv-sidebar-close"));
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

  function nativeText(node, limit = 600) {
    if (!node) return "";
    const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT, {
      acceptNode: text => {
        if (text.parentElement?.closest('[data-cv-owned], .sr-only, [data-turn-disclosure-button]')) return NodeFilter.FILTER_REJECT;
        const action = text.parentElement?.closest("button");
        return action && action !== node && node.contains(action) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
      }
    });
    let result = "", text;
    while ((text = walker.nextNode()) && result.length < limit) result += `${text.textContent} `;
    return result.replace(/\s+/g, " ").trim();
  }

  function uniquePicture(index) {
    // After the bundled photos have all been assigned, distinct local landscape
    // illustrations keep long lists from recycling somebody else's picture.
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 48 48"); svg.setAttribute("aria-hidden", "true");
    const part = (tag, attributes) => { const node = document.createElementNS(svg.namespaceURI, tag); for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, String(value)); svg.append(node); };
    const hue = (index * 137.508) % 360;
    part("rect", {width: 48, height: 48, fill: `hsl(${hue} 44% 35%)`});
    part("circle", {cx: 10 + index % 29, cy: 8 + index % 11, r: 4 + index % 5, fill: `hsl(${(hue + 60) % 360} 80% 82%)`});
    part("path", {d: `M0 40  ${7 + index % 12} ${16 + index % 10}  ${28 + index % 10} 48H0Z`, fill: `hsl(${(hue + 20) % 360} 31% 55%)`});
    part("path", {d: `M8 48  ${26 + index % 17} ${18 + index % 15} 48 39V48Z`, fill: `hsl(${(hue + 345) % 360} 40% 24%)`});
    for (let bit = 0; bit < 12; bit++) if ((index >>> bit) & 1) part("circle", {cx: 4 + (bit % 6) * 8, cy: 3 + Math.floor(bit / 6) * 5, r: .65, fill: "#fff", opacity: .7});
    return svg;
  }

  function setPhoto(container, key) {
    let photo = container.querySelector(":scope > .cv-photo");
    if (!photo) {
      photo = element("span", "cv-photo");
      photo.setAttribute("aria-hidden", "true");
      container.append(photo);
    }
    const index = pictures?.assign(key) ?? 0;
    if (photo.getAttribute("data-cv-avatar") === String(index)) return;
    photo.setAttribute("data-cv-avatar", String(index));
    photo.replaceChildren();
    if (index < 16) {
      photo.style.removeProperty("background-image");
      photo.style.setProperty("--cv-avatar-x", `${(index % 4) * 100 / 3}%`);
      photo.style.setProperty("--cv-avatar-y", `${Math.floor(index / 4) * 100 / 3}%`);
    } else {
      photo.style.setProperty("background-image", "none");
      photo.append(uniquePicture(index));
    }
  }

  function rowKey(row, link, kind, title) {
    const href = link.getAttribute("href");
    if (href) {
      try { const url = new URL(href, location.origin); if (url.origin === location.origin) return `chat:${url.pathname}`; } catch { /* Use a native identity below. */ }
    }
    const nativeId = ROW_ID_ATTRIBUTES.map(attribute => row.getAttribute(attribute)).find(Boolean);
    return `${kind}:${nativeId || title}`;
  }

  function messageKey(message, role) {
    for (const attribute of MESSAGE_IDS) {
      const unit = message.closest(`[${attribute}]`);
      const value = unit?.getAttribute(attribute);
      if (value) return `message:${location.pathname}:${role}:${attribute}:${value}`;
    }
    const turn = message.closest('[data-testid^="conversation-turn-"]');
    return turn ? `message:${location.pathname}:${role}:${turn.getAttribute("data-testid")}` : null;
  }

  function parseTimestamp(value) {
    return metadata?.parseTimestamp(value) || null;
  }

  function nativeTimestamp(node, row = false) {
    // Only semantic metadata belongs here. A time printed inside a response,
    // code block, citation or mixed-role virtual turn is not its send time.
    for (const attribute of row ? ROW_TIME_ATTRIBUTES : TIME_ATTRIBUTES) {
      const parsed = parseTimestamp(node.getAttribute(attribute));
      if (parsed) return parsed;
    }
    const time = node.querySelector(':scope > [data-message-metadata] time[datetime], :scope > [data-sidebar-item-metadata] time[datetime], :scope > time[data-message-time][datetime], :scope > time[data-conversation-time][datetime]');
    return time && !time.closest('[data-cv-owned], .markdown, .prose, [data-response-body], [data-markdown-text-style], pre, code') ? parseTimestamp(time.getAttribute("datetime")) : null;
  }

  function timestamp(node, key, row = false) {
    const native = nativeTimestamp(node, row);
    if (native) return {date: native, source: "native"};
    if (row) {
      const fromPath = key?.match(/(?:^|\/)c\/([^/?#]+)/)?.[1];
      const ids = [fromPath, node.getAttribute("data-sidebar-archive-chatgpt-id"), node.getAttribute("data-sidebar-chatgpt-conversation-key"), node.getAttribute("data-app-action-sidebar-thread-id")];
      for (const id of ids) { const date = id && timestamps?.conversation(id); if (date) return {date, source: "native"}; }
    } else {
      const role = node.matches(USER_MESSAGE) ? "user" : "assistant";
      const ids = new Set(messageMenuIds(node));
      // A shared turn can name both the prompt and its replies. Match author
      // and identity before accepting a date; multiple replies are ambiguous.
      const matches = [...ids].map(id => timestamps?.message(id, {role})).filter(Boolean);
      if (matches.length === 1) return {date: matches[0], source: "native"};
      if (ids.size === 1) {
        const date = timestamps?.message([...ids][0], {role, allowUntyped: true});
        if (date) return {date, source: "native"};
      }
      const fromMessage = timestamps?.messageAt?.(node, {ids: [...ids], role});
      if (fromMessage) return {date: fromMessage, source: "native"};
    }
    return null;
  }

  function updateTime(time, stamp, row = false) {
    time.hidden = !stamp;
    if (!stamp) { time.textContent = ""; time.removeAttribute("datetime"); time.removeAttribute("title"); time.removeAttribute("aria-label"); time.removeAttribute("data-cv-time-source"); return; }
    const iso = stamp.date?.toISOString();
    const text = stamp.display || (row && sidebarDates ? sidebarDates(stamp.date) : timeFormat.format(stamp.date));
    const description = t("nativeTime").replace("{time}", stamp.label || dateFormat.format(stamp.date));
    if (!iso) time.removeAttribute("datetime");
    else if (time.dateTime !== iso) time.dateTime = iso;
    if (time.textContent !== text) time.textContent = text;
    if (time.title !== description) time.title = description;
    time.setAttribute("aria-label", description);
    time.setAttribute("data-cv-time-source", stamp.source);
    if (row) time.setAttribute("data-cv-date-label", String(!/^\d{2}:\d{2}$/.test(text)));
  }

  function setProjectAvatar(avatar, project) {
    avatar.classList.toggle("cv-project-avatar", project);
    let badge = avatar.querySelector(":scope > .cv-project-badge");
    if (project && !badge) {
      badge = element("span", "cv-project-badge");
      badge.setAttribute("aria-hidden", "true");
      badge.append(icon("group"));
      avatar.append(badge);
    } else if (!project) badge?.remove();
  }

  function decorateRow(row, key, stamp, kind, status) {
    let avatar = row.querySelector(":scope > .cv-row-avatar");
    if (!avatar) {
      avatar = own(element("span", "cv-row-avatar"));
      avatar.setAttribute("aria-hidden", "true");
      row.append(avatar);
    }
    setPhoto(avatar, key);
    setProjectAvatar(avatar, kind === "project");
    let clock = avatar.querySelector(":scope > .cv-avatar-clock");
    if (status.scheduled && !clock) {
      clock = element("span", "cv-avatar-clock");
      clock.title = t("scheduledConversation");
      clock.append(icon("clock"));
      avatar.append(clock);
    } else if (!status.scheduled) clock?.remove();
    const link = row.matches("[data-cv-chat-link]") ? row : row.querySelector("[data-cv-chat-link]");
    let scheduledLabel = link?.querySelector(":scope > .cv-scheduled-label");
    if (status.scheduled && link && !scheduledLabel) {
      scheduledLabel = own(element("span", "cv-visually-hidden cv-scheduled-label", t("scheduledConversation")));
      link.append(scheduledLabel);
    } else if (!status.scheduled && scheduledLabel) { scheduledLabel.remove(); owned.delete(scheduledLabel); }
    let time = row.querySelector(":scope > .cv-row-time");
    if (stamp) {
      if (!time) { time = own(element("time", "cv-row-time")); row.append(time); }
      updateTime(time, stamp, true);
    } else if (time) { time.remove(); owned.delete(time); }
    let badge = row.querySelector(":scope > .cv-unread-badge");
    if (status.unread) {
      mark(row, "data-cv-unread", "true");
      if (!badge) { badge = own(element("span", "cv-unread-badge")); row.append(badge); }
      badge.setAttribute("role", "img");
      const count = status.count;
      const text = count === null ? "" : count > 99 ? "99+" : String(count);
      if (badge.textContent !== text) badge.textContent = text;
      badge.setAttribute("aria-label", count === null ? t("unreadConversation") : t("unreadMessages").replace("{count}", String(count)));
      badge.title = badge.getAttribute("aria-label");
      badge.setAttribute("data-cv-count", count === null ? "unknown" : String(count));
    } else {
      restoreAttribute(row, "data-cv-unread");
      if (badge) { badge.remove(); owned.delete(badge); }
    }
  }

  function rowPreview(link, text, checks) {
    let preview = link.querySelector(":scope > .cv-row-preview");
    if (!preview) {
      preview = own(element("span", "cv-row-preview"));
      const marks = element("span", "cv-preview-checks");
      marks.setAttribute("aria-hidden", "true");
      marks.append(icon("checks"));
      preview.append(marks, element("span", "cv-preview-text"));
      link.append(preview);
    }
    const content = preview.querySelector(".cv-preview-text");
    if (content.textContent !== text) content.textContent = text;
    // The checks are presentation only; ChatGPT has no WhatsApp read receipts.
    preview.querySelector(".cv-preview-checks").hidden = !checks;
  }

  function showTyping(parent, active) {
    let indicator = parent?.querySelector(":scope > .cv-typing");
    if (active && parent && !indicator) {
      indicator = own(element("span", "cv-typing"));
      indicator.append(element("span", "cv-typing-label", t("typing")));
      parent.append(indicator);
    } else if (!active && indicator) { indicator.remove(); owned.delete(indicator); }
    if (active) mark(parent, "data-cv-typing", "true");
    else if (parent) restoreAttribute(parent, "data-cv-typing");
  }

  function nativeGenerationActive() {
    if (!main?.isConnected) return false;
    for (const node of main.querySelectorAll('[data-is-streaming="true"], [data-talvt-turn-state], [data-cv-composer] button, button[data-testid="stop-button"]')) {
      if (node.closest('[data-cv-owned], [role="dialog"], [role="menu"]') || !node.getClientRects().length || node.disabled) continue;
      if (node.getAttribute("data-is-streaming") === "true" || /^(?:streaming|running|in_progress|in-progress|generating)$/.test(node.getAttribute("data-talvt-turn-state") || "")) return true;
      const label = `${node.getAttribute("aria-label") || ""} ${node.getAttribute("data-testid") || ""}`;
      if (/stop|parar|interromper/i.test(label) && !/dictat|ditad|record|grava|voice|voz|audio|áudio/i.test(label)) return true;
    }
    return false;
  }

  const NATIVE_UNREAD_MARKER = '[data-sidebar-unread-indicator], [data-unread-indicator], [data-unread-dot], [data-testid*="unread" i], [data-testid*="new-response" i], [data-sidebar-indicator="unread"], [data-sidebar-indicator="new_response"], [data-sidebar-status="unread"]';
  const isUnreadVisual = node => node.matches(NATIVE_UNREAD_MARKER) && ![...UNREAD_ATTRIBUTES, "data-unread-indicator", "data-sidebar-unread-indicator", "data-unread-dot"].some(name => /^(?:false|0)$/.test(node.getAttribute(name) || ""));
  function hideDuplicateUnread(row, current) {
    // Work's unread dot can be an aria-hidden, unlabelled coloured circle.
    // Only suppress non-interactive, text-free decorations on a row already
    // displaying our own badge; leave title, links, buttons and other icons alone.
    for (const node of row.querySelectorAll(`span, div, svg, ${NATIVE_UNREAD_MARKER}`)) {
      if (node.closest('[data-cv-owned], button, [role="button"], [role="menu"], [role="dialog"], [role="listbox"]') || node.querySelector('a, button, input, [role="button"], [data-thread-title], [data-cv-chat-link]') || node.textContent.trim()) continue;
      if (isUnreadVisual(node)) { mark(node, "data-cv-row-unread-native"); current.unreads.add(node); continue; }
      if (node.children.length && !(node.localName === "svg" && node.children.length === 1 && node.firstElementChild.localName === "circle")) continue;
      const style = getComputedStyle(node);
      const w = parseFloat(style.width), h = parseFloat(style.height);
      if (!(w >= 3 && w <= 18 && h >= 3 && h <= 18 && Math.abs(w - h) <= 2)) continue;
      const circle = node.localName === "svg" ? node.firstElementChild : node;
      const paint = node.localName === "svg" && circle ? getComputedStyle(circle).fill : style.backgroundColor;
      const rgb = /^rgba?\((\d+)[, ]+([\d.]+)[, ]+([\d.]+)/i.exec(paint);
      const oklch = /^oklch\([\d.%]+\s+([\d.]+)\s+([\d.]+)/i.exec(paint);
      const purple = (rgb && Number(rgb[3]) > Number(rgb[2]) + 15 && Number(rgb[1]) > Number(rgb[2]) + 10) ||
        (oklch && Number(oklch[1]) > .04 && Number(oklch[2]) >= 255 && Number(oklch[2]) <= 335);
      const rounded = node.localName === "svg" || parseFloat(style.borderTopLeftRadius) >= Math.min(w, h) / 2 - 1 || style.borderTopLeftRadius.endsWith("%") || node.classList.contains("rounded-full");
      if (purple && rounded) { mark(node, "data-cv-row-unread-native"); current.unreads.add(node); }
    }
  }

  function rowIndicators(row, current) {
    const processing = /processing|processando|in progress|em andamento|generating|gerando|respondendo|responding|thinking|pensando|running|working/i;
    const unreadLabel = /\bunread\b|\bunseen\b|new (?:messages?|response)|não lid[ao]s?|novas? mensagens?|nova resposta/i;
    const candidates = [...row.querySelectorAll(`[role="status"], [role="progressbar"], [role="img"][aria-label], [data-sidebar-status], [data-unread-count], [data-sidebar-unread-count], ${NATIVE_UNREAD_MARKER}`)].filter(node => !node.hidden && (node.getAttribute("aria-hidden") !== "true" || isUnreadVisual(node) || unreadLabel.test(node.getAttribute("aria-label") || "")) && !node.closest('[data-cv-owned], [role="menu"], [role="listbox"], [role="dialog"], button'));
    const indicator = row.getAttribute("data-sidebar-indicator") || row.getAttribute("data-app-action-sidebar-thread-status") || "";
    let typing = /^(?:processing|running|working|streaming|in_progress|in-progress|generating)$/.test(indicator) || row.getAttribute("aria-busy") === "true";
    let scheduled = /^(?:scheduled|agendado)$/.test(indicator);
    let unread = /^(?:unread|unseen|new_message|new_response)$/.test(indicator);
    let count = null;
    let rowCount = null;
    let nativeUnreadKnown = unread;
    for (const name of UNREAD_ATTRIBUTES) {
      const value = row.getAttribute(name);
      if (value === "true" || value === "false" || /^\d{1,6}$/.test(value || "")) nativeUnreadKnown = true;
      if (value === "true") unread = true;
      else if (value && /^\d{1,6}$/.test(value)) { rowCount = Number(value); unread = rowCount > 0; count = rowCount || null; }
    }
    const visible = [];
    for (const node of candidates) {
      const label = `${node.getAttribute("aria-label") || ""} ${node.getAttribute("title") || ""} ${node.getAttribute("data-sidebar-status") || ""}`;
      const progress = processing.test(label) || node.getAttribute("role") === "progressbar";
      const clock = /scheduled|agendad|clock|rel[oó]gio/i.test(label);
      const originalCount = UNREAD_ATTRIBUTES.map(name => node.getAttribute(name)).find(value => /^\d{1,6}$/.test(value || "")) || (unreadLabel.test(label) ? label.match(/\b(\d{1,6})\b/)?.[1] : undefined);
      if (unreadLabel.test(label) || originalCount !== undefined || isUnreadVisual(node)) nativeUnreadKnown = true;
      const fresh = !(originalCount !== undefined && Number(originalCount) === 0) && (isUnreadVisual(node) || unreadLabel.test(label) || UNREAD_ATTRIBUTES.some(name => /^(?:true|[1-9]\d{0,5})$/.test(node.getAttribute(name) || "")));
      if (fresh) {
        unread = true;
        if (originalCount) count = Math.max(count || 0, Number(originalCount));
        mark(node, "data-cv-row-unread-native"); current.unreads.add(node);
      }
      if (clock) { scheduled = true; mark(node, "data-cv-row-clock"); current.clocks.add(node); }
      if (progress) { typing = true; mark(node, "data-cv-row-progress"); current.progress.add(node); }
      if (!progress && !clock && !fresh && node.getAttribute("role") !== "img") visible.push(node);
    }
    if (visible.length) {
      let host = visible[0];
      while (host.parentElement && host.parentElement !== row && !host.parentElement.querySelector('a, button, [data-cv-chat-link], [data-thread-title], [role="menu"]')) host = host.parentElement;
      // This branch owns only native status badges. Keep it in React's DOM;
      // CSS places it on the lower line without moving or replacing its nodes.
      mark(host, "data-cv-row-status"); current.hosts.add(host);
      for (let parent = host.parentElement; parent && parent !== row; parent = parent.parentElement) {
        mark(parent, "data-cv-row-status-shell"); current.shells.add(parent);
      }
    }
    if (rowCount !== null) { unread = rowCount > 0; count = rowCount || null; }
    return {typing, scheduled, unread, count, nativeUnreadKnown};
  }

  function conversationIsVisible() {
    if (document.hidden || !main?.isConnected) return false;
    const last = [...main.querySelectorAll(MESSAGE)].filter(node => !node.closest(DIALOG)).at(-1);
    if (!last) return false;
    const bottom = last.getBoundingClientRect().bottom;
    const composer = main.querySelector("[data-cv-composer]")?.getBoundingClientRect();
    const top = header?.getBoundingClientRect().bottom || 0;
    return bottom > top && bottom <= (composer?.top || innerHeight) + 24;
  }

  function updateConversationActivity(key, status, selected, visible) {
    let state = conversationActivity.get(key);
    const now = performance.now();
    if (!state) {
      state = {typing: status.typing, nativeTyping: status.nativeTyping, route: selected ? location.pathname : null, unread: 0, pendingAt: null, pendingRoute: null};
      conversationActivity.set(key, state);
      if (conversationActivity.size > 500) conversationActivity.delete(conversationActivity.keys().next().value);
    } else if (state.typing && !status.typing) {
      // The composer Stop button disappears when navigating away too. That
      // transition alone is not evidence that the previous chat completed.
      state.pendingAt = state.nativeTyping || (selected && state.route === location.pathname) ? now + 350 : null;
      state.pendingRoute = state.pendingAt !== null && !state.nativeTyping ? location.pathname : null;
    }
    state.typing = status.typing;
    state.nativeTyping = status.nativeTyping;
    state.route = selected ? location.pathname : null;
    if (status.typing || status.nativeUnreadKnown ||
        (state.pendingRoute !== null && (!selected || state.pendingRoute !== location.pathname))) {
      state.pendingAt = null;
      state.pendingRoute = null;
    }
    if (state.pendingAt !== null) {
      if (now >= state.pendingAt) {
        // Ignore a transient spinner remount. Only a stable completion we saw
        // locally can add a count; initial load and date/title updates cannot.
        if (!(selected && visible)) state.unread++;
        state.pendingAt = null;
        state.pendingRoute = null;
      } else if (!activityTimer) {
        activityTimer = setTimeout(() => { activityTimer = null; schedule(); }, Math.max(1, state.pendingAt - now));
      }
    }
    if (status.nativeUnreadKnown) state.unread = 0;
    if (selected && visible) state.unread = 0;
    if (!status.unread && state.unread) { status.unread = true; status.count = state.unread; }
    if (state.unread) hasLocalUnread = true;
  }

  function decorateMessage(message, role) {
    if (message.querySelector("pre, table, .katex-display, [data-math-block], img, video")) mark(message, "data-cv-rich", "true");
    else restoreAttribute(message, "data-cv-rich");
    const paragraphs = [...message.querySelectorAll("p")].filter(node => !node.closest("[data-cv-owned]"));
    const complex = message.hasAttribute("data-cv-rich") || message.querySelector('ul, ol, blockquote, hr, details, figure, h1, h2, h3, h5, h6, h4:not(.sr-only)');
    const nativeChildren = [...message.children].filter(node => !node.hasAttribute("data-cv-owned") && !node.classList.contains("sr-only"));
    const anchor = !complex && paragraphs.length === 1 ? paragraphs[0] : !complex && !paragraphs.length && !nativeChildren.length ? message :
      !complex && !paragraphs.length ? message.querySelector(":scope > .whitespace-pre-wrap") : null;
    for (const previous of [message, ...message.querySelectorAll("[data-cv-meta-anchor]")]) if (previous !== anchor) restoreAttribute(previous, "data-cv-meta-anchor");
    if (anchor) { mark(message, "data-cv-inline-meta", "true"); mark(anchor, "data-cv-meta-anchor"); }
    else restoreAttribute(message, "data-cv-inline-meta");
    let meta = message.querySelector(":scope > .cv-message-meta");
    if (!meta) {
      meta = own(element("span", "cv-message-meta"));
      const time = element("time", "cv-message-time");
      meta.append(time);
      if (role === "user") {
        const checks = element("span", "cv-message-checks");
        checks.title = t("displayedMessage");
        checks.setAttribute("aria-hidden", "true");
        checks.append(icon("checks"));
        meta.append(checks);
      }
      message.append(meta);
    }
    const stamp = timestamp(message, messageKey(message, role)) || menuTimes.get(messageKey(message, role));
    updateTime(meta.querySelector("time"), stamp);
    meta.hidden = !stamp && role !== "user";
    mark(message, "data-cv-time-known", String(Boolean(stamp)));
    if (!message.querySelector(":scope > .cv-bubble-tail")) {
      const tail = own(element("span", "cv-bubble-tail"));
      tail.setAttribute("aria-hidden", "true");
      message.append(tail);
    }
  }

  function decorateStreams() {
    const active = new Set();
    for (const start of main.querySelectorAll("[data-chatgpt-agent-turn-start]")) {
      // Work mounts the live activity in this sibling; its parent uses
      // display:contents and therefore cannot paint a message background.
      const stream = start.nextElementSibling;
      if (!stream || stream.tagName !== "DIV" || stream.closest(DIALOG) || stream.matches(MESSAGE) || stream.querySelector(`${MESSAGE}, ${EDITOR}, ${DIALOG}`)) continue;
      mark(stream, "data-cv-stream", "true");
      active.add(stream);
      const turn = stream.closest("[data-virtualized-turn]");
      if (turn) mark(turn, "data-cv-virtual-turn");
      for (const hidden of [stream, ...stream.querySelectorAll("[data-cv-native-thoughts]")]) restoreAttribute(hidden, "data-cv-native-thoughts");
    }
    for (const previous of main.querySelectorAll("[data-cv-stream]")) if (!active.has(previous)) restoreAttribute(previous, "data-cv-stream");
  }

  function closeEmoji(returnFocus = false) {
    if (!emojiPicker) return;
    const {panel, trigger} = emojiPicker;
    panel.hidden = true;
    trigger.setAttribute("aria-expanded", "false");
    emojiPicker = null;
    if (returnFocus && trigger.isConnected) trigger.focus();
  }

  function replaceGlyph(control, glyph) {
    for (const svg of control.querySelectorAll("svg")) if (!svg.closest("[data-cv-owned]")) mark(svg, "data-cv-native-glyph");
    mark(control, "data-cv-icon-control");
    let replacement = control.querySelector(":scope > .cv-replacement-glyph");
    if (!replacement) {
      replacement = own(element("span", "cv-replacement-glyph"));
      replacement.setAttribute("aria-hidden", "true");
      control.append(replacement);
    }
    if (replacement.getAttribute("data-cv-glyph") !== glyph) {
      replacement.replaceChildren(icon(glyph));
      replacement.setAttribute("data-cv-glyph", glyph);
    }
  }

  function restoreGlyph(control) {
    for (const svg of control.querySelectorAll("[data-cv-native-glyph]")) restoreAttribute(svg, "data-cv-native-glyph");
    restoreAttribute(control, "data-cv-icon-control");
    const replacement = control.querySelector(":scope > .cv-replacement-glyph");
    if (replacement) { replacement.remove(); owned.delete(replacement); }
  }

  function nativeCall(kind) {
    const controls = main?.querySelectorAll('[data-cv-composer] button, [data-cv-native-header] button') || [];
    return [...controls].find(control => {
      if (control.closest("[data-cv-owned]") || control.disabled || control.getAttribute("aria-disabled") === "true") return false;
      const label = `${control.getAttribute("aria-label") || ""} ${control.getAttribute("data-testid") || ""}`;
      return kind === "video" ? /(?:video|v[ií]deo|camera|câmera)/i.test(label) : /(?:voice|voz|composer-speech)/i.test(label) && !/(?:dictat|ditar|video|v[ií]deo|camera|câmera)/i.test(label);
    });
  }

  function decorateHeaderActions() {
    const actions = header?.querySelector(".cv-header-actions");
    if (!actions) return;
    const proxied = new Set();
    for (const kind of ["video", "voice"]) {
      let proxy = actions.querySelector(`.cv-header-${kind}`);
      const target = nativeCall(kind);
      if (!proxy && target) {
        proxy = button(kind === "voice" ? "phone" : "video", t(kind === "voice" ? "voiceChat" : "videoChat"), () => nativeCall(kind)?.click(), `cv-header-action cv-header-${kind}`);
        actions.insertBefore(proxy, actions.querySelector(':scope > .cv-icon-button:not(.cv-header-action)'));
      }
      if (proxy) proxy.hidden = !target;
      if (target && kind === "voice") { mark(target, "data-cv-proxied-voice"); proxied.add(target); }
    }
    for (const previous of main.querySelectorAll("[data-cv-proxied-voice]")) if (!proxied.has(previous)) restoreAttribute(previous, "data-cv-proxied-voice");
  }

  function decorateComposer(form, editor) {
    const attachment = form.querySelector('[data-composer-navigation-target="add-context"], button[aria-label*="files" i], button[aria-label*="attach" i], button[aria-label*="arquivos" i], button[aria-label*="anexar" i]');
    if (attachment) replaceGlyph(attachment, "attach");
    const dictation = [...form.querySelectorAll('button[data-dictation-button], button[aria-label*="dictat" i], button[aria-label*="ditar" i], button[aria-label*="ditado" i]')]
      .find(control => (!control.hasAttribute("data-dictation-button") || control.getAttribute("data-dictation-button") === "idle") && !/stop|parar|encerrar|recording|gravando/i.test(control.getAttribute("aria-label") || ""));
    for (const previous of form.querySelectorAll("[data-cv-dictation-control]")) if (previous !== dictation) { restoreGlyph(previous); restoreAttribute(previous, "data-cv-dictation-control"); }
    if (dictation) { replaceGlyph(dictation, "microphone"); mark(dictation, "data-cv-dictation-control"); }
    const send = [...form.querySelectorAll('button[type="submit"], button[data-testid="send-button"]')].find(control => !control.closest("[data-cv-owned]") && !/stop|parar/i.test(`${control.getAttribute("data-testid")} ${control.getAttribute("aria-label")}`));
    for (const previous of form.querySelectorAll('[data-cv-send-control]')) if (previous !== send) { restoreGlyph(previous); restoreAttribute(previous, "data-cv-send-control"); }
    if (send) { replaceGlyph(send, "send"); mark(send, "data-cv-send-control"); }
    const stop = [...form.querySelectorAll('button[data-testid="stop-button"], button[aria-label]')].find(control => {
      const label = `${control.getAttribute("data-testid") || ""} ${control.getAttribute("aria-label") || ""}`;
      return !control.closest("[data-cv-owned]") && /stop|parar|interromper/i.test(label) && !/dictat|ditad|record|grava|voice|voz|audio|áudio/i.test(label);
    });
    const primary = stop || send;
    for (const previous of form.querySelectorAll("[data-cv-primary-control]")) if (previous !== primary) restoreAttribute(previous, "data-cv-primary-control");
    if (primary) mark(primary, "data-cv-primary-control");
    for (let node = primary?.parentElement; node && node !== form && !node.matches('[data-composer-footer-responsive], [data-composer-body], [data-composer-surface-variant]'); node = node.parentElement) {
      mark(node, "data-cv-primary-wrap");
    }
    for (const control of [primary, attachment, dictation].filter(Boolean)) {
      for (let node = control.parentElement; node && node !== form; node = node.parentElement) {
        if (node.closest(DIALOG)) break;
        mark(node, "data-cv-composer-fixed");
      }
    }
    for (let node = editor.parentElement; node && node !== form; node = node.parentElement) {
      if (node.matches('[data-composer-footer-responsive], [data-composer-body], [data-composer-surface-variant]') || node.querySelector('[data-composer-leading-controls], [data-composer-trailing-controls]')) break;
      mark(node, "data-cv-editor-wrap");
    }
    const previous = composerStates.get(form);
    if (previous?.editor === editor && previous.trigger.isConnected && previous.panel.isConnected) return;
    if (previous) {
      if (emojiPicker?.trigger === previous.trigger) closeEmoji();
      for (const node of [previous.trigger, previous.panel, previous.ownedLeading]) if (node) { node.remove(); owned.delete(node); }
    }
    let leading = form.querySelector("[data-composer-leading-controls]");
    if (leading) mark(leading, "data-cv-composer-leading");
    else {
      leading = own(element("span", "cv-composer-leading"));
      const inputCell = editor.closest("[data-composer-input]") || editor;
      inputCell.before(leading);
    }
    const panel = own(element("div", "cv-emoji-popover"));
    panel.hidden = true;
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-label", t("emojiPicker"));
    const grid = element("div", "cv-emoji-grid");
    panel.append(grid);
    let savedSelection = null;
    const remember = () => {
      if (editor.tagName === "TEXTAREA") savedSelection = {start: editor.selectionStart, end: editor.selectionEnd};
      else {
        const selection = document.getSelection();
        savedSelection = selection?.rangeCount && editor.contains(selection.getRangeAt(0).commonAncestorContainer) ? selection.getRangeAt(0).cloneRange() : null;
      }
    };
    const trigger = own(button("emoji", t("insertEmoji"), () => {
      if (!panel.hidden) { closeEmoji(true); return; }
      remember(); closeMenu(); closeEmoji();
      panel.hidden = false;
      trigger.setAttribute("aria-expanded", "true");
      emojiPicker = {panel, trigger};
      grid.querySelector("button")?.focus();
    }, "cv-emoji-button"));
    trigger.setAttribute("aria-haspopup", "dialog");
    trigger.setAttribute("aria-expanded", "false");
    trigger.addEventListener("pointerdown", event => {
      if (event.button === 0) { remember(); event.preventDefault(); }
    });
    const emojis = ["🙂", "😀", "😂", "🥹", "😍", "😎", "🤔", "😅", "😭", "😮", "😴", "🤗", "👍", "👏", "🙌", "🙏", "💚", "❤️", "✨", "🎉", "🔥", "✅", "☕", "👋"];
    for (const emoji of emojis) {
      const choice = element("button", "cv-emoji-choice", emoji);
      choice.type = "button";
      choice.setAttribute("data-cv-emoji", emoji);
      choice.addEventListener("click", () => {
        editor.focus();
        if (editor.tagName === "TEXTAREA") {
          if (savedSelection) editor.setSelectionRange(savedSelection.start, savedSelection.end);
        } else {
          const selection = document.getSelection();
          const range = savedSelection?.startContainer?.isConnected && editor.contains(savedSelection.commonAncestorContainer) ? savedSelection : document.createRange();
          if (range !== savedSelection) { range.selectNodeContents(editor); range.collapse(false); }
          selection.removeAllRanges(); selection.addRange(range);
        }
        let inserted = false;
        // Native editing preserves the site's input handlers and undo history.
        // Never replace the contentEditable subtree used by the application.
        try { inserted = document.execCommand("insertText", false, emoji); } catch { /* Textarea fallback below. */ }
        if (!inserted && editor.tagName === "TEXTAREA") {
          editor.setRangeText(emoji, editor.selectionStart, editor.selectionEnd, "end");
          editor.dispatchEvent(new InputEvent("input", {bubbles: true, inputType: "insertText", data: emoji}));
          inserted = true;
        }
        if (inserted) { updateEditorPlaceholder(editor); closeEmoji(); editor.focus(); }
        else { trigger.title = t("emojiFailed"); closeEmoji(true); }
      });
      grid.append(choice);
    }
    panel.addEventListener("keydown", event => {
      if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); closeEmoji(true); return; }
      if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"].includes(event.key)) return;
      event.preventDefault();
      const items = [...grid.children], index = items.indexOf(document.activeElement);
      const offset = {ArrowLeft: -1, ArrowRight: 1, ArrowUp: -6, ArrowDown: 6}[event.key];
      const next = event.key === "Home" ? 0 : event.key === "End" ? items.length - 1 : (index + offset + items.length) % items.length;
      items[next].focus();
    });
    panel.addEventListener("focusout", event => {
      // A native focus transition briefly exposes BODY as activeElement. Keep
      // the picker open when pointer or keyboard focus moves to another emoji.
      if (event.relatedTarget && (panel.contains(event.relatedTarget) || event.relatedTarget === trigger)) return;
      queueMicrotask(() => {
        if (emojiPicker?.panel === panel && !panel.contains(document.activeElement) && document.activeElement !== trigger) closeEmoji();
      });
    });
    leading.append(trigger);
    form.append(panel);
    composerStates.set(form, {editor, trigger, panel, ownedLeading: leading.hasAttribute("data-cv-owned") ? leading : null});
  }

  function filterChats() {
    if (!sidebar) return;
    const needle = fold(query.trim());
    const rows = new Map();
    for (const anchor of sidebar.querySelectorAll('a[href*="/c/"]')) {
      let url;
      try { url = new URL(anchor.getAttribute("href"), location.origin); } catch { continue; }
      if (url.origin !== location.origin || !url.pathname.includes("/c/")) continue;
      const row = anchor.closest("[data-sidebar-archive-chatgpt-id], [data-app-action-sidebar-thread-row], [data-sidebar-item], li") || anchor;
      const existing = rows.get(row);
      if (!existing || anchor.querySelector("[data-thread-title]") || anchor.closest("[data-thread-title-trigger]")) rows.set(row, {kind: "chat", link: anchor});
    }
    for (const [selector, kind] of [["[data-app-action-sidebar-project-row]", "project"], ["[data-app-action-sidebar-thread-row]", "task"]]) {
      for (const row of sidebar.querySelectorAll(selector)) {
        const link = row.getAttribute("role") === "button" ? (row.querySelector("[data-marquee-text]") || row) : (row.querySelector("a,button") || row);
        if (!rows.has(row)) rows.set(row, {kind, link});
      }
    }
    const kinds = new Set([...rows.values()].map(row => row.kind));
    const links = new Set([...rows.values()].map(row => row.link));
    for (const previous of sidebar.querySelectorAll("[data-cv-chat-link]")) if (!links.has(previous)) {
      restoreAttribute(previous, "data-cv-chat-link"); restoreAttribute(previous, "data-cv-preview");
      const preview = previous.querySelector(":scope > .cv-row-preview");
      if (preview) { preview.remove(); owned.delete(preview); }
      showTyping(previous, false);
    }
    if (category !== "all" && !kinds.has(category)) category = "all";
    for (const filter of filters?.children || []) {
      const key = filter.dataset.cvCategory;
      filter.hidden = key !== "all" && !kinds.has(key);
      filter.setAttribute("aria-pressed", String(key === category));
    }
    let matches = 0;
    let headerKey = `chat:${location.pathname}`;
    let headerName = settings.contactName;
    let headerProject = false;
    const generating = nativeGenerationActive();
    let headerTyping = generating;
    const indicators = {hosts: new Set(), progress: new Set(), shells: new Set(), clocks: new Set(), unreads: new Set()};
    const visibleConversation = conversationIsVisible();
    hasLocalUnread = false;
    for (const [row, {kind, link}] of rows) {
      const titleNode = row.querySelector("[data-thread-title], [data-marquee-content]") || link;
      const title = row.getAttribute("data-app-action-sidebar-project-label") || nativeText(titleNode);
      const initial = Array.from(title)[0] || "C";
      mark(row, "data-cv-chat-row");
      mark(row, "data-cv-row-kind", kind);
      mark(row, "data-cv-initial", initial.toLocaleUpperCase());
      mark(link, "data-cv-chat-link");
      const rowMenus = row.querySelectorAll('button[aria-label="Ações do chat"], button[aria-label="Opções do chat"], button[aria-label="Opções da conversa"], button[aria-label*="chat actions" i], button[aria-label*="chat options" i], button[aria-label*="conversation options" i], button[aria-label^="Ações do projeto"], button[aria-label^="Opções do projeto"], button[aria-label*="project actions" i], button[aria-label*="project options" i]');
      for (const control of rowMenus) {
        replaceGlyph(control, "rowMenu");
        mark(control, "data-cv-row-menu-control");
      }
      for (const control of row.querySelectorAll('button[aria-label], button[title]')) {
        if (control.closest('[data-cv-owned], [role="menu"], [role="dialog"]')) continue;
        const pin = /\b(?:pin|unpin|fixar|desafixar)\b/i.test(`${control.getAttribute("aria-label") || ""} ${control.title}`);
        if (pin && rowMenus.length) mark(control, "data-cv-row-pin-control");
        else restoreAttribute(control, "data-cv-row-pin-control");
      }
      const subtitle = row.querySelector("[data-thread-subtitle], [data-sidebar-item-description]");
      let preview = subtitle?.textContent?.trim() || t(kind === "chat" ? "conversationLabel" : kind === "project" ? "projectLabel" : "taskLabel");
      let previewRole = subtitle?.getAttribute("data-message-author-role") || row.getAttribute("data-last-message-role");
      const selected = link.getAttribute("aria-current") === "page" || row.getAttribute("aria-current") === "page" || row.getAttribute("data-app-action-sidebar-thread-active") === "true" || row.getAttribute("data-app-action-sidebar-thread-selected") === "true" || (link.getAttribute("href")?.startsWith("/c/") && new URL(link.href, location.origin).pathname === location.pathname);
      if (selected && kind === "chat" && main?.isConnected) {
        const message = [...main.querySelectorAll(MESSAGE)].at(-1);
        const body = message?.querySelector('[data-markdown-text-style="assistant-message"], [data-response-body]') || message;
        const latest = nativeText(body);
        if (latest) preview = Array.from(latest).slice(0, 100).join("");
        if (message) previewRole = message.matches(USER_MESSAGE) ? "user" : "assistant";
      }
      mark(link, "data-cv-preview", preview);
      const status = rowIndicators(row, indicators);
      status.nativeTyping = status.typing;
      status.typing ||= selected && generating;
      if (status.typing) mark(row, "data-cv-row-typing", "true");
      else restoreAttribute(row, "data-cv-row-typing");
      showTyping(link, status.typing);
      const key = rowKey(row, link, kind, title);
      updateConversationActivity(key, status, selected, visibleConversation);
      rowPreview(link, preview, kind === "chat" && !status.typing && !status.unread && previewRole !== "assistant");
      if (selected) { headerKey = key; headerTyping = status.typing; headerProject = kind === "project"; if (settings.contactName === api.defaults.contactName && title) headerName = title; }
      decorateRow(row, key, timestamp(row, key, true), kind, status);
      if (status.unread) hideDuplicateUnread(row, indicators);
      const visible = (category === "all" || kind === category) && (!needle || fold(title).includes(needle));
      if (visible) { restoreAttribute(row, "data-cv-filtered"); matches++; }
      else mark(row, "data-cv-filtered");
    }
    for (const [name, current] of [["data-cv-row-status", indicators.hosts], ["data-cv-row-progress", indicators.progress], ["data-cv-row-status-shell", indicators.shells], ["data-cv-row-clock", indicators.clocks], ["data-cv-row-unread-native", indicators.unreads]]) {
      for (const previous of sidebar.querySelectorAll(`[${name}]`)) if (!current.has(previous)) restoreAttribute(previous, name);
    }
    const headerAvatar = header?.querySelector(".cv-avatar");
    if (headerAvatar) { setPhoto(headerAvatar, headerKey); setProjectAvatar(headerAvatar, headerProject); }
    const contact = header?.querySelector(".cv-contact-name");
    if (contact && contact.textContent !== headerName) contact.textContent = headerName;
    showTyping(header?.querySelector(".cv-contact"), headerTyping);
    if (searchStatus) {
      const empty = Boolean(needle && !matches);
      if (searchStatus.hidden === empty) searchStatus.hidden = !empty;
      const status = empty ? t("noChats") : "";
      if (searchStatus.textContent !== status) searchStatus.textContent = status;
    }
  }

  function decorate() {
    decorateStreams();
    const scrollButtons = new Set();
    for (const control of main.querySelectorAll('button[aria-label], button[class*="scroll-to-bottom"]')) {
      if (control.closest('[data-cv-owned], [role="dialog"], [role="menu"]')) continue;
      const label = control.getAttribute("aria-label") || "";
      if (!control.classList.contains("group/scroll-to-bottom") && !/^(?:Rolar até (?:o )?(?:final|fim)|Ir para a última mensagem|Scroll to (?:the )?(?:bottom|latest)(?: message)?|Go to (?:the )?(?:bottom|latest)(?: message)?)$/i.test(label)) continue;
      mark(control, "data-cv-scroll-bottom");
      replaceGlyph(control, "next");
      for (const child of control.children) {
        if (!child.hasAttribute("data-cv-owned") && child.tagName === "SPAN" && child.querySelector("svg") && !child.querySelector('button, a, input, [role="menu"], [role="dialog"]')) mark(child, "data-cv-native-scroll-visual");
      }
      scrollButtons.add(control);
    }
    for (const previous of main.querySelectorAll("[data-cv-scroll-bottom]")) if (!scrollButtons.has(previous)) {
      restoreGlyph(previous); restoreAttribute(previous, "data-cv-scroll-bottom");
      for (const child of previous.querySelectorAll("[data-cv-native-scroll-visual]")) restoreAttribute(child, "data-cv-native-scroll-visual");
    }
    for (const message of main.querySelectorAll(MESSAGE)) {
      if (message.closest(DIALOG)) continue;
      const role = message.matches(USER_MESSAGE) ? "user" : "assistant";
      mark(message, "data-cv-message", role);
      decorateMessage(message, role);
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
      if (form) decorateComposer(form, editor);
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
    for (const panel of main.querySelectorAll('[data-summary-panel-variant="summary"], [data-thread-summary-panel-toggle="true"]')) {
      mark(panel, "data-cv-native-summary");
      if (summaryVisible && panel.matches('[data-summary-panel-variant="summary"]')) mark(panel, "data-cv-surface-visible", "true");
    }
    for (const actions of main.querySelectorAll(".turn-action-controls")) mark(actions, "data-cv-message-actions");
    for (const disclosure of main.querySelectorAll("[data-turn-disclosure-button]")) {
      if (disclosure.closest("[data-cv-stream]")) continue;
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
    decorateMessageMenus();
    // Virtualized native nodes can be reinserted later. Restore them before
    // releasing references, so an old decoration never becomes their baseline.
    for (const [node, attributes] of tracked) if (!node.isConnected) {
      for (const [name, original] of attributes) {
        if (original === null) node.removeAttribute(name);
        else node.setAttribute(name, original);
      }
      tracked.delete(node);
    }
    for (const node of owned) if (!node.isConnected) { node.remove(); owned.delete(node); }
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
    if (!document.head) return;
    if (!tabState) {
      tabState = {title: document.title, appliedTitle: null, icons: new Map(), extraIcon: null};
    }
    if (observedHead !== document.head) {
      headObserver.disconnect();
      observedHead = document.head;
      headObserver.observe(observedHead, {childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["href", "rel", "type", "sizes"]});
    }
    if (document.title !== tabState.appliedTitle) tabState.title = document.title;
    if (document.title !== TAB_TITLE) document.title = TAB_TITLE;
    tabState.appliedTitle = TAB_TITLE;
    const iconURL = browser.runtime.getURL(TAB_ICON);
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
    observedHead = null;
    if (document.title === tabState.appliedTitle) document.title = tabState.title;
    const iconURL = browser.runtime.getURL(TAB_ICON);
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

  function deactivate(preserveActivity = false) {
    themeLatched = false;
    clearTimeout(timer);
    timer = null;
    clearTimeout(clockRetryTimer);
    clockRetryTimer = null;
    clearTimeout(calendarTimer);
    calendarTimer = null;
    clearTimeout(activityTimer);
    activityTimer = null;
    restoreTab();
    closeMenu();
    clearNativeAction();
    closeConversationSearch();
    closeEmoji();
    restoreAll();
    for (const node of owned) node.remove();
    owned.clear();
    messageActionGroups.clear();
    stopMenuRead();
    if (!preserveActivity) { conversationActivity.clear(); menuTimes.clear(); hasLocalUnread = false; }
    conversationSearch = null;
    summaryVisible = false;
    main = sidebar = sidebarPanel = header = sidebarTools = searchInput = searchStatus = backdrop = filters = classicRail = null;
    query = "";
    category = "all";
  }

  // Keep the root and sidebar mounted across conversation-only remounts.
  // Restore only the old transcript's tracked attributes and owned nodes.
  function switchMain(next) {
    if (main === next) return;
    closeMenu(); closeEmoji(); closeConversationSearch(); clearNativeAction();
    if (main) {
      for (const [node, attributes] of tracked) if (node === main || main.contains(node)) {
        for (const name of [...attributes.keys()]) restoreAttribute(node, name);
      }
      for (const node of owned) if (main.contains(node)) { node.remove(); owned.delete(node); }
    }
    header?.remove(); owned.delete(header); header = null;
    conversationSearch?.panel.remove(); owned.delete(conversationSearch?.panel); conversationSearch = null;
    messageActionGroups.clear();
    main = next;
  }

  function refresh() {
    timer = null;
    if (suspended || !settings.enabled || blockedRoute()) { deactivate(); return; }
    if (root !== document.documentElement) {
      for (const name of [...(tracked.get(root)?.keys() || [])]) restoreAttribute(root, name);
      root = document.documentElement;
    }
    const routeChanged = currentRoute !== location.pathname;
    if (routeChanged) {
      // Keys include the route, role and message identity. Keep confirmed
      // menu clocks for a return to the same chat, in memory only.
      stopMenuRead();
      currentRoute = location.pathname; summaryVisible = false;
      clearTimeout(clockRetryTimer); clockRetryTimer = null;
      closeMenu(); closeEmoji(); closeConversationSearch(); clearNativeAction();
      for (const panel of document.querySelectorAll("[data-cv-surface-visible]")) restoreAttribute(panel, "data-cv-surface-visible");
    }
    const nextMain = findMain();
    const recognized = hasConversation(nextMain);
    const nextSidebar = findSidebar();
    if (!recognized && !(chatRoute() && themeLatched)) { deactivate(); return; }
    themeLatched = true;
    // Do not infer activation from a DOM attribute React can remove. Keep
    // the root active through empty/hidden transitions and repair it first.
    mark(root, "data-cv-active", "true");
    appearance();
    switchMain(nextMain);
    if (main) mark(main, "data-cv-main");
    if (sidebar !== nextSidebar) {
      setSidebar(false, false);
      if (sidebar) for (const [node, attributes] of tracked) if (node === sidebar || node === sidebarPanel || sidebar.contains(node)) {
        for (const name of [...attributes.keys()]) restoreAttribute(node, name);
      }
      if (sidebar) for (const node of owned) if (sidebar.contains(node)) { node.remove(); owned.delete(node); }
      sidebarTools?.remove(); owned.delete(sidebarTools);
      classicRail?.remove(); owned.delete(classicRail);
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
    if (!main) { updateTab(); return; }
    if (!header?.isConnected || !main.contains(header)) {
      header?.remove(); owned.delete(header);
      closeMenu();
      conversationSearch?.panel.remove();
      conversationSearch = null;
      createHeader();
    }
    if (!backdrop?.isConnected) {
      backdrop = own(element("button", "cv-backdrop"));
      backdrop.type = "button";
      backdrop.hidden = true;
      backdrop.setAttribute("aria-label", t("closeSidebar"));
      backdrop.addEventListener("click", () => setSidebar(false));
      document.body.append(backdrop);
    }
    appearance();
    timestamps?.refresh();
    decorate();
    filterChats();
    decorateHeaderActions();
    syncMenuActions();
    updateConversationSearch(0, false);
    updateTab();
    if (!calendarTimer) {
      const midnight = new Date();
      midnight.setHours(24, 0, 0, 0);
      calendarTimer = setTimeout(() => { calendarTimer = null; schedule(); }, Math.max(1000, midnight.getTime() - Date.now()));
    }
  }

  function schedule() {
    if (!timer && !suspended && settings.enabled) timer = setTimeout(refresh, 100);
  }

  // Native SPA navigation can update history without a DOM mutation or leave
  // an older transcript hidden in the tree. Check only structural health, not
  // every message, and perform a full refresh only when something changed.
  function checkHealth() {
    if (suspended || !settings.enabled || document.hidden) return;
    if (currentRoute !== location.pathname || root !== document.documentElement) { schedule(); return; }
    if (blockedRoute()) { if (themeLatched) schedule(); return; }
    const candidate = findMain();
    const nextSidebar = findSidebar();
    if (!themeLatched) {
      if (hasConversation(candidate)) schedule();
      return;
    }
    if (candidate !== main || nextSidebar !== sidebar) { schedule(); return; }
    const editor = candidate && pageEditor(candidate);
    const first = candidate?.querySelector(MESSAGE);
    if (root.getAttribute("data-cv-active") !== "true" ||
      (candidate && (!candidate.hasAttribute("data-cv-main") || !header?.isConnected || !candidate.contains(header))) ||
      (sidebar && (!sidebar.hasAttribute("data-cv-sidebar") || !sidebarTools?.isConnected || !sidebar.contains(sidebarTools))) ||
      (editor && !editor.hasAttribute("data-cv-editor")) || (first && !first.hasAttribute("data-cv-message"))) schedule();
  }

  function stopHealthCheck() { clearInterval(healthTimer); healthTimer = null; }

  function metadataChanged(record) {
    const candidates = [record.target, ...record.addedNodes || []];
    return candidates.some(node => {
      const element = node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement;
      const script = element?.closest("script");
      return script && (/json/i.test(script.type) || /__reactRouterContext\.streamController\.enqueue\s*\(/.test(script.textContent));
    });
  }

  const observer = new MutationObserver((records) => {
    // Native hydration can remove only our additions, without introducing any
    // new native element. Those removals still require a shell repair.
    if (currentRoute !== location.pathname || root !== document.documentElement || (main && !main.isConnected) ||
        (themeLatched && [header, sidebarTools, backdrop, classicRail].some(node => node && !node.isConnected))) schedule();
    for (const record of records) {
      const target = record.target.nodeType === Node.ELEMENT_NODE ? record.target : record.target.parentElement;
      if (target === root && record.type === "attributes") {
        if (themeLatched && (root.getAttribute("data-cv-active") !== "true" ||
            root.getAttribute("data-cv-controls") !== String(settings.nativeControls) ||
            root.getAttribute("data-cv-theme") !== (settings.colorScheme === "system" ? (darkQuery.matches ? "dark" : "light") : settings.colorScheme))) schedule();
        continue;
      }
      if (target?.closest("[data-cv-owned]")) continue;
      if (record.type === "attributes" && ["class", "style"].includes(record.attributeName)) {
        // Ignore ordinary animation/streaming style changes. Visibility and
        // unread-dot changes are reconciled without rescanning on each token.
        if (target?.matches(MAIN_SURFACE) || (main && target?.contains(main)) || target?.closest('[data-cv-chat-row][data-cv-unread="true"]')) schedule();
        continue;
      }
      if (metadataChanged(record)) { schedule(); break; }
      // Native menu clocks may be mounted lazily or updated as text only.
      if (target?.closest('[role="menu"], [data-native-menu-surface]') &&
          ["childList", "characterData"].includes(record.type)) { schedule(); break; }
      if (target?.closest("head")) continue;
      if (activeMenu && ["characterData", "childList"].includes(record.type)) {
        const referencedLabel = [...activeMenu.menu.querySelectorAll(".cv-native-action")].some(item => {
          const control = menuItemActions.get(item)?.target;
          return control?.getAttribute("aria-labelledby")?.split(/\s+/).some(id => document.getElementById(id)?.contains(target));
        });
        if (target?.closest('button, [role="button"]') || referencedLabel) { schedule(); break; }
      }
      if (conversationSearch && !conversationSearch.panel.hidden && target?.closest("[data-cv-message]") && record.type === "characterData") { schedule(); break; }
      const unstamped = target?.closest('[data-cv-message][data-cv-time-known="false"]');
      if (unstamped && (record.type === "characterData" || (record.type === "childList" && [...record.addedNodes, ...record.removedNodes].some(node => node.nodeType === Node.TEXT_NODE)))) {
        // Original message props may arrive after the first token. Retry only
        // while native text changes, at most once a second for each message.
        const now = performance.now();
        const remaining = 1000 - (now - (clockRetries.get(unstamped) ?? -Infinity));
        if (remaining <= 0) { clockRetries.set(unstamped, now); schedule(); }
        else if (!clockRetryTimer) clockRetryTimer = setTimeout(() => { clockRetryTimer = null; schedule(); }, remaining);
      }
      // Native rename actions can update only a text node. React to sidebar
      // text without rescanning the transcript on every streamed token.
      if (sidebar?.contains(target) && ["characterData", "childList"].includes(record.type)) { schedule(); break; }
      // Text-token streaming inside an already decorated message needs no scan.
      if (target?.closest("[data-cv-message]") && record.type === "childList") {
        const message = target.closest("[data-cv-message]");
        const structural = [...record.addedNodes, ...record.removedNodes].some(node => node.nodeType === Node.ELEMENT_NODE && !node.hasAttribute("data-cv-owned"));
        if (structural || Boolean(message.querySelector("pre, table, .katex-display, [data-math-block], img, video")) !== message.hasAttribute("data-cv-rich")) schedule();
        continue;
      }
      if (record.type === "attributes" || [...record.addedNodes, ...record.removedNodes].some((node) => node.nodeType === Node.ELEMENT_NODE && !node.hasAttribute("data-cv-owned"))) { schedule(); break; }
    }
  });
  const headObserver = new MutationObserver(records => { updateTab(); if (records.some(metadataChanged)) schedule(); });

  function applySettings(next) {
    settings = api.normalize(next);
    if (settings.enabled && !suspended) {
      if (!observing) {
        observer.observe(document, {childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ["id", "href", "role", "class", "style", "data-unread-indicator", "data-sidebar-unread-indicator", "data-unread-dot", "contenteditable", "data-id", "data-composer-markdown", "data-message-author-role", "data-user-message-bubble", "data-chatgpt-assistant-response", "data-chatgpt-agent-turn-start", "data-testid", "aria-label", "aria-labelledby", "aria-disabled", "aria-hidden", "hidden", "title", "disabled", "datetime", "data-dictation-button", "data-composer-placement", "data-app-shell-main-surface", "data-app-shell-sidebar-open", "aria-busy", "aria-current", "data-selected", "data-sidebar-indicator", "data-sidebar-status", "data-app-action-sidebar-thread-status", "data-app-action-sidebar-thread-active", "data-app-action-sidebar-thread-selected", "data-is-streaming", "data-talvt-turn-state", "data-cv-active", "data-cv-theme", "data-cv-controls", "data-cv-main", "data-cv-sidebar", ...TIME_ATTRIBUTES, ...ROW_TIME_ATTRIBUTES, ...MESSAGE_IDS, ...ROW_ID_ATTRIBUTES, ...UNREAD_ATTRIBUTES]});
        observing = true;
      }
      if (!healthTimer) healthTimer = setInterval(checkHealth, 650);
      refresh();
    } else {
      stopHealthCheck();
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
  window.addEventListener("hashchange", schedule);
  window.navigation?.addEventListener("currententrychange", schedule);
  window.navigation?.addEventListener("navigatesuccess", schedule);
  document.addEventListener("click", event => {
    // The SPA changes routes using pushState, which does not emit popstate.
    // Schedule a reconciliation for native in-app conversation links.
    const anchor = event.target.closest?.('a[href^="/c/"], a[href^="/local/"], a[href^="/"]');
    if (anchor && !event.defaultPrevented) setTimeout(schedule, 0);
  }, true);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) schedule(); });
  window.addEventListener("pageshow", () => { if (suspended) { suspended = false; applySettings(settings); } });
  window.addEventListener("pagehide", () => { suspended = true; stopHealthCheck(); observer.disconnect(); observing = false; deactivate(); });
  function observeNativeClockInteraction(event) {
    if (!settings.enabled || !event.isTrusted) return;
    const target = event.target.closest?.('button, [role="button"]');
    if (!nativeMenuTrigger(target) || !moreMessageActions(target.getAttribute("aria-label") || target.title || "")) return;
    if (event.type === "keydown" && !["Enter", " ", "ArrowDown"].includes(event.key)) return;
    for (const [message, groups] of messageActionGroups) {
      if (groups.some(group => group.contains(target))) { watchMessageMenu(message, target); break; }
    }
  }
  document.addEventListener("pointerdown", observeNativeClockInteraction, true);
  document.addEventListener("keydown", observeNativeClockInteraction, true);
  document.addEventListener("pointerdown", event => {
    const state = nativeAction;
    // The forwarded pointerdown on a native anchor must not dismiss itself.
    if (!state || state.target.contains(event.target) || event.target.closest('[role="menu"], [role="listbox"], [role="dialog"], [data-radix-popper-content-wrapper], [data-dropdown-overlay], [data-popover-content], [data-native-menu-surface], [popover]')) return;
    setTimeout(() => { if (nativeAction === state) clearNativeAction(); }, 0);
  }, true);
  document.addEventListener("click", (event) => {
    if (activeMenu && !activeMenu.menu.contains(event.target) && !activeMenu.trigger.contains(event.target)) closeMenu();
    if (emojiPicker && !emojiPicker.panel.contains(event.target) && !emojiPicker.trigger.contains(event.target)) closeEmoji();
    if (narrowQuery.matches && sidebar?.contains(event.target) && event.target.closest("a[href]")) setSidebar(false, false);
  });
  document.addEventListener("scroll", event => {
    if (activeMenu?.message && !activeMenu.menu.contains(event.target)) {
      // Focusing an offscreen trigger can queue a scroll event that arrives
      // after its menu opens. Close only when the measured anchor actually
      // moved, not for that earlier scroll or an unrelated scrolling pane.
      const {trigger, anchorBounds} = activeMenu;
      const bounds = trigger.getBoundingClientRect();
      if (!trigger.isConnected || ["top", "right", "bottom", "left"].some(edge => Math.abs(bounds[edge] - anchorBounds[edge]) > 0.5)) closeMenu();
    }
    if (hasLocalUnread && (event.target === document || main?.contains(event.target))) schedule();
  }, true);
  window.addEventListener("resize", () => { if (activeMenu?.message) closeMenu(); });
  document.addEventListener("input", event => {
    const editor = event.target.closest?.("[data-cv-editor]");
    if (editor && main?.contains(editor)) updateEditorPlaceholder(editor);
  });
  document.addEventListener("keydown", (event) => {
    if (nativeAction && event.key === "Escape") { queueMicrotask(() => clearNativeAction(true)); return; }
    if (activeMenu && event.key === "Escape") { event.preventDefault(); closeMenu(true); return; }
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
