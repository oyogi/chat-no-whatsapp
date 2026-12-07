// SPDX-License-Identifier: MIT
// DOM integration tests run only on original, synthetic fixtures. Network
// requests are fulfilled locally; no ChatGPT account or real messages are used.
const { test, expect } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');

const projectRoot = path.resolve(__dirname, '..');
const extension = path.join(projectRoot, 'extension');
const messages = JSON.parse(fs.readFileSync(path.join(extension, '_locales/en/messages.json'), 'utf8'));
const pageErrors = new WeakMap();
const defaultSettings = {
  enabled: true,
  colorScheme: 'light',
  disguiseTab: false,
  tabTitle: 'Conversations',
  contactName: 'Assistant',
  density: 'comfortable',
  nativeControls: false,
};

async function loadFixture(page, name = 'classic-chat', options = {}) {
  const html = options.html || fs.readFileSync(path.join(__dirname, 'fixtures', `${name}.html`), 'utf8');
  await page.route('**/*', async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin !== 'https://chatgpt.com') return route.abort();
    if (request.resourceType() === 'document') {
      return route.fulfill({ status: 200, contentType: 'text/html', body: html });
    }
    const assetName = path.basename(url.pathname);
    const localAsset = path.join(extension, 'assets', assetName);
    if (/^(?:wallpaper\.svg|icon(?:-\d+)?\.(?:svg|png))$/.test(assetName) && fs.existsSync(localAsset)) {
      return route.fulfill({ status: 200, path: localAsset, contentType: assetName.endsWith('.svg') ? 'image/svg+xml' : 'image/png' });
    }
    if (/icon\.(svg|png)$/.test(url.pathname)) {
      return route.fulfill({
        status: 200,
        contentType: 'image/svg+xml',
        body: '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><rect width="32" height="32" rx="8" fill="#16845a"/></svg>',
      });
    }
    return route.abort();
  });
  await page.addInitScript(({ initial, localized, failStorage }) => {
    const listeners = new Set();
    const values = { chatveilSettings: initial };
    const clone = value => JSON.parse(JSON.stringify(value));
    const set = async update => {
      const changes = {};
      for (const [key, value] of Object.entries(update)) {
        changes[key] = { oldValue: clone(values[key] ?? null), newValue: clone(value) };
        values[key] = clone(value);
      }
      for (const listener of listeners) listener(changes, 'local');
    };
    window.browser = {
      i18n: { getMessage: key => localized[key]?.message || '' },
      runtime: {
        getURL: value => `https://chatgpt.com/__chatveil-extension/${value}`,
        sendMessage: async message => {
          if (message?.type !== 'chatveil:update-settings') throw new Error('Unexpected synthetic runtime message');
          const next = window.ChatVeilSettings.normalize({ ...values.chatveilSettings, ...message.patch });
          await set({ chatveilSettings: next });
          return { ok: true, settings: clone(next) };
        },
      },
      storage: {
        local: {
          get: async key => {
            if (failStorage) throw new Error('Synthetic preferences read failure');
            return { [key]: clone(values[key]) };
          },
          set,
        },
        onChanged: { addListener: listener => listeners.add(listener) },
      },
    };
    // This testing bridge belongs only to this fixture, never to the extension.
    window.__chatveilTest = {
      setSettings: patch => set({ chatveilSettings: { ...values.chatveilSettings, ...patch } }),
    };
  }, {
    initial: { ...defaultSettings, ...options.settings },
    localized: messages,
    failStorage: Boolean(options.failStorage),
  });
  await page.goto('https://chatgpt.com/', { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => {
    // Preserve references and every original attribute so disabling can be
    // checked against the untouched native page, not a re-created approximation.
    window.__nativeNodes = [...document.querySelectorAll('*')].map(node => ({
      node,
      attributes: [...node.attributes].map(attribute => [attribute.name, attribute.value]).sort(),
    }));
  });
  await page.addStyleTag({ path: path.join(extension, 'theme.css') });
  await page.addScriptTag({ path: path.join(extension, 'shared.js') });
  await page.addScriptTag({ path: path.join(extension, 'content.js') });
  if (!options.failStorage && !options.unknown && options.settings?.enabled !== false) {
    await expect(page.locator('.cv-chat-header')).toHaveCount(1);
  }
}

async function preferences(page, patch) {
  await page.evaluate(value => window.__chatveilTest.setSettings(value), patch);
}

async function expectNoHorizontalPageOverflow(page) {
  await expect.poll(() => page.evaluate(() =>
    Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - window.innerWidth
  ), { message: 'Long code or tables must not widen the page' }).toBeLessThanOrEqual(1);
}

test.beforeEach(async ({ page }) => {
  const errors = [];
  pageErrors.set(page, errors);
  page.on('pageerror', error => errors.push(error.message));
});

test.afterEach(async ({ page }) => {
  expect(pageErrors.get(page), 'Unexpected errors in the native page or content script').toEqual([]);
});

for (const fixture of ['work-home', 'classic-chat']) {
  test(`${fixture}: preserves the native editor, form and send handlers`, async ({ page }, testInfo) => {
    await loadFixture(page, fixture);
    const editor = fixture === 'work-home'
      ? page.locator('[data-composer-markdown][contenteditable="true"]')
      : page.locator('#prompt-textarea');
    await expect(editor).toBeVisible();
    await expect(page.locator('.cv-chat-header')).toHaveCount(1);
    expect(await page.evaluate(() => window.fixture.editor.isConnected &&
      window.fixture.editor === document.querySelector('[data-composer-markdown], #prompt-textarea') &&
      window.fixture.form === document.querySelector('[data-cv-composer]'))).toBe(true);
    await page.screenshot({ path: testInfo.outputPath(`${fixture}-light.png`), fullPage: true, caret: 'initial' });

    await editor.fill('A message sent through the original native editor.');
    await page.locator('[data-cv-composer] button[type="submit"]').click();
    await expect.poll(() => page.evaluate(() => window.fixture.sends)).toBe(1);
    expect(await page.evaluate(() => window.fixture.lastMessage)).toBe('A message sent through the original native editor.');

    // Extra ChatGPT controls must remain reachable when requested.
    await page.locator('.cv-chat-header .cv-menu-toggle').click();
    await page.locator('.cv-chat-header').getByRole('menuitem', { name: 'Show ChatGPT controls', exact: true }).click();
    await expect(page.locator('[data-cv-native-header]')).toBeVisible();
    if (fixture === 'classic-chat') {
      await page.getByRole('button', { name: 'Copy response', exact: true }).first().click();
      expect(await page.evaluate(() => window.fixture.copies)).toBe(1);
    } else {
      await expect(page.getByRole('button', { name: 'Selecionar modelo do ChatGPT', exact: true })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Adicionar arquivos e mais', exact: true })).toBeVisible();
    }
    await expectNoHorizontalPageOverflow(page);
  });

  test(`${fixture}: preference changes are live and disabling restores the original DOM`, async ({ page }, testInfo) => {
    await loadFixture(page, fixture);
    const originalTitle = await page.title();
    const lightColor = await page.locator('.cv-chat-header').evaluate(node => getComputedStyle(node).backgroundColor);
    await preferences(page, { colorScheme: 'dark', density: 'compact', contactName: 'Project notes', nativeControls: true });
    await expect(page.locator('.cv-contact-name')).toHaveText('Project notes');
    await expect(page.locator('[data-cv-native-header]')).toBeVisible();
    const darkColor = await page.locator('.cv-chat-header').evaluate(node => getComputedStyle(node).backgroundColor);
    expect(darkColor).not.toBe(lightColor);
    await page.screenshot({ path: testInfo.outputPath(`${fixture}-dark.png`), fullPage: true, caret: 'initial' });
    await preferences(page, { colorScheme: 'system' });
    await page.emulateMedia({ colorScheme: 'light' });
    await expect.poll(() => page.locator('.cv-chat-header').evaluate(node => getComputedStyle(node).backgroundColor)).toBe(lightColor);
    await page.emulateMedia({ colorScheme: 'dark' });
    await expect.poll(() => page.locator('.cv-chat-header').evaluate(node => getComputedStyle(node).backgroundColor)).toBe(darkColor);

    await preferences(page, { enabled: false });
    await expect(page.locator('[data-cv-owned]')).toHaveCount(0);
    await expect(page.locator('[data-cv-main], [data-cv-sidebar], [data-cv-composer], [data-cv-message]')).toHaveCount(0);
    await expect(page).toHaveTitle(originalTitle);
    const differences = await page.evaluate(() => window.__nativeNodes.flatMap(({ node, attributes }) => {
      const current = [...node.attributes].map(attribute => [attribute.name, attribute.value]).sort();
      return JSON.stringify(attributes) === JSON.stringify(current) ? [] : [{ tag: node.tagName, before: attributes, after: current }];
    }));
    expect(differences, 'Original native attributes must all be restored').toEqual([]);
    expect(await page.evaluate(() => window.fixture.editor.isConnected && window.fixture.form.isConnected)).toBe(true);

    await preferences(page, { enabled: true, colorScheme: 'light', nativeControls: false });
    await expect(page.locator('.cv-chat-header')).toHaveCount(1);
    await expect(page.locator('.cv-sidebar-tools')).toHaveCount(1);
    await expect(page.locator('[data-cv-native-header]')).toBeHidden();
    expect(await page.locator('.cv-chat-header').evaluate(node => getComputedStyle(node).backgroundColor)).toBe(lightColor);
  });
}

test('streamed responses keep their native nodes and event handlers', async ({ page }) => {
  await loadFixture(page);
  await page.evaluate(() => {
    const turn = document.createElement('article');
    turn.dataset.testid = 'conversation-turn-5';
    turn.dataset.turn = 'assistant';
    const response = document.createElement('div');
    response.dataset.messageAuthorRole = 'assistant';
    const paragraph = document.createElement('p');
    const text = document.createTextNode('Here');
    paragraph.append(text);
    response.append(paragraph);
    turn.append(response);
    document.getElementById('transcript').append(turn);
    window.fixture.stream = { turn, response, paragraph, text, clicks: 0 };
    paragraph.addEventListener('click', () => { window.fixture.stream.clicks += 1; });
  });
  const response = page.locator('[data-testid="conversation-turn-5"] [data-message-author-role="assistant"]');
  await expect(response).toHaveAttribute('data-cv-message', 'assistant');
  await page.evaluate(async () => {
    for (const token of [' is', ' a', ' streamed', ' response.']) {
      window.fixture.stream.text.appendData(token);
      await new Promise(resolve => setTimeout(resolve, 20));
    }
  });
  await expect(response).toHaveText('Here is a streamed response.');
  expect(await page.evaluate(() => {
    const original = window.fixture.stream;
    return original.response === document.querySelector('[data-testid="conversation-turn-5"] [data-message-author-role]') &&
      original.paragraph.firstChild === original.text;
  })).toBe(true);
  await response.locator('p').click();
  expect(await page.evaluate(() => window.fixture.stream.clicks)).toBe(1);
  await expectNoHorizontalPageOverflow(page);
});

test('SPA main replacement is themed once and leaves the native navigation intact', async ({ page }) => {
  await loadFixture(page);
  await page.evaluate(() => {
    window.fixture.originalSidebar = document.getElementById('history');
    const nextMain = document.createElement('main');
    nextMain.id = 'replacement-main';
    const form = document.createElement('form');
    form.dataset.chatgptComposer = '';
    const editor = document.createElement('div');
    editor.dataset.composerMarkdown = '';
    editor.contentEditable = 'true';
    editor.setAttribute('role', 'textbox');
    editor.setAttribute('aria-label', 'Replacement message');
    const send = document.createElement('button');
    send.type = 'submit';
    send.textContent = 'Send replacement';
    form.append(editor, send);
    nextMain.append(form);
    window.fixture.replacement = { main: nextMain, editor, form, sends: 0 };
    form.addEventListener('submit', event => { event.preventDefault(); window.fixture.replacement.sends += 1; });
    history.pushState({}, '', '/c/fixture-replacement');
    document.querySelector('main').replaceWith(nextMain);
  });
  await expect(page.locator('#replacement-main .cv-chat-header')).toHaveCount(1);
  await expect(page.locator('.cv-sidebar-tools')).toHaveCount(1);
  expect(await page.evaluate(() => window.fixture.originalSidebar === document.getElementById('history'))).toBe(true);
  await page.getByRole('textbox', { name: 'Message', exact: true }).fill('Navigation still works.');
  await page.getByRole('button', { name: 'Send replacement' }).click();
  expect(await page.evaluate(() => window.fixture.replacement.sends)).toBe(1);
});

test('tab disguise is opt in and restores the latest native SPA title and icon', async ({ page }) => {
  await loadFixture(page);
  await expect(page).toHaveTitle('Weekend project – ChatGPT');
  await expect(page.locator('link[rel="icon"]')).toHaveAttribute('href', '/fixture-icon.png');
  await preferences(page, { disguiseTab: true, tabTitle: 'Conversations' });
  await expect(page).toHaveTitle('Conversations');
  await expect(page.locator('link[rel="icon"]')).toHaveAttribute('href', /__chatveil-extension\/assets\/icon\.svg$/);
  await page.evaluate(() => {
    history.pushState({}, '', '/c/new-native-topic');
    document.title = 'New native topic – ChatGPT';
    // A page may update only href, leaving its existing type/sizes unchanged.
    document.querySelector('link[rel="icon"]').setAttribute('href', '/next-icon.png');
  });
  await expect(page).toHaveTitle('Conversations');
  await preferences(page, { tabTitle: 'Team notes' });
  await expect(page).toHaveTitle('Team notes');
  await preferences(page, { enabled: false });
  await expect(page).toHaveTitle('New native topic – ChatGPT');
  await expect(page.locator('link[rel="icon"]')).toHaveAttribute('href', '/next-icon.png');
  await expect(page.locator('link[rel="icon"]')).toHaveAttribute('type', 'image/png');
  await expect(page.locator('link[rel="icon"]')).toHaveAttribute('sizes', '32x32');
});

test('temporary tab icon is removed when the native page had no icon', async ({ page }) => {
  await loadFixture(page, 'work-home');
  await expect(page.locator('link[rel~="icon"]')).toHaveCount(0);
  await preferences(page, { disguiseTab: true });
  await expect(page.locator('link[rel~="icon"]')).toHaveCount(1);
  await preferences(page, { disguiseTab: false });
  await expect(page.locator('link[rel~="icon"]')).toHaveCount(0);
  await expect(page).toHaveTitle('ChatGPT');
});

test('sidebar search filters native chats, Work tasks and projects without removing them', async ({ page }) => {
  await loadFixture(page, 'work-home');
  const search = page.getByRole('searchbox', { name: 'Search this list' });
  await search.fill('PLANEJAMENTO');
  await expect(page.getByRole('link', { name: 'Planejamento da semana' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Ideias para um projeto' })).toBeHidden();
  await expect(page.getByRole('link', { name: 'Tarefa de demonstração' })).toBeHidden();
  await expect(page.getByRole('button', { name: 'Projeto exemplo' })).toBeHidden();
  await expect(page.locator('[data-app-action-sidebar-thread-row]')).toHaveCount(1);
  await expect(page.locator('[data-app-action-sidebar-project-row]')).toHaveCount(1);
  await search.fill('tarefa');
  await expect(page.getByRole('link', { name: 'Tarefa de demonstração' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Planejamento da semana' })).toBeHidden();
  await search.fill('no matching conversations');
  await expect(page.locator('.cv-empty-search')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Tarefa de demonstração' })).toBeHidden();
  await search.press('Escape');
  await expect(search).toHaveValue('');
  await expect(page.getByRole('link', { name: 'Ideias para um projeto' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Tarefa de demonstração' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Projeto exemplo' })).toBeVisible();
  await expect(page.locator('.cv-empty-search')).toBeHidden();
});

test('sidebar search is accent insensitive and newly mounted chats are included', async ({ page }) => {
  await loadFixture(page);
  const search = page.getByRole('searchbox', { name: 'Search this list' });
  await search.fill('CAFE');
  await expect(page.getByRole('link', { name: 'Receitas com café' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Weekend project' })).toBeHidden();
  await page.evaluate(() => {
    const row = document.createElement('li');
    row.dataset.sidebarItem = '';
    const link = document.createElement('a');
    link.href = '/c/another-recipe';
    link.textContent = 'Café da manhã';
    row.append(link);
    const unmatched = document.createElement('li');
    unmatched.dataset.sidebarItem = '';
    const otherLink = document.createElement('a');
    otherLink.href = '/c/network-reference';
    otherLink.textContent = 'Network reference';
    unmatched.append(otherLink);
    document.querySelector('#history ol').append(row, unmatched);
  });
  await expect(page.getByRole('link', { name: 'Café da manhã' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Network reference' })).toBeHidden();
  await preferences(page, { enabled: false });
  await expect(page.getByRole('link', { name: 'Weekend project' })).toBeVisible();
});

for (const width of [390, 768]) {
  test(`mobile drawer at ${width}px traps focus, clears search and restores focus on Escape`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 844 });
    await loadFixture(page);
    await expectNoHorizontalPageOverflow(page);
    const code = page.locator('pre').first();
    expect(await code.evaluate(node => node.scrollWidth > node.clientWidth)).toBe(true);
    const toggle = page.getByRole('button', { name: 'Open conversations', exact: true });
    await toggle.click();
    const search = page.getByRole('searchbox', { name: 'Search this list' });
    await expect(search).toBeFocused();
    await expect(page.locator('aside')).toHaveAttribute('aria-modal', 'true');
    await expect(page.locator('main')).toHaveAttribute('inert', '');
    const account = page.getByRole('button', { name: 'Account settings' });
    // The classic layout gains a real navigation rail before its native list.
    // The trap must include that rail, not merely cycle within the list.
    const first = page.locator('.cv-rail').getByRole('button', { name: 'Conversations', exact: true });
    await account.focus();
    await page.keyboard.press('Tab');
    await expect(first).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(account).toBeFocused();
    await search.fill('nothing matches');
    await page.keyboard.press('Escape');
    await expect(search).toHaveValue('');
    await expect(search).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(toggle).toBeFocused();
    await expect(page.locator('aside')).toBeHidden();
    await expect(page.locator('main')).not.toHaveAttribute('inert', '');
    await expectNoHorizontalPageOverflow(page);
    await page.screenshot({ path: testInfo.outputPath(`mobile-${width}.png`), fullPage: true, caret: 'initial' });
  });
}

test('unknown login surfaces remain native', async ({ page }) => {
  const html = '<!doctype html><html lang="en"><head><title>Sign in</title></head><body><main><h1>Sign in</h1><form><label>Email <input type="email"></label><button type="button">Continue</button></form></main></body></html>';
  await loadFixture(page, 'unused', { html, unknown: true });
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Continue' })).toBeVisible();
  await expect(page.locator('[data-cv-owned], [data-cv-main]')).toHaveCount(0);
  await expect(page.locator('html')).not.toHaveAttribute('data-cv-active', 'true');
  await expect(page).toHaveTitle('Sign in');
});

test('a preferences read failure leaves the original interface usable', async ({ page }) => {
  await loadFixture(page, 'classic-chat', { failStorage: true });
  await expect(page.locator('#page-header')).toBeVisible();
  await expect(page.locator('[data-cv-owned], [data-cv-composer]')).toHaveCount(0);
  await expect(page.locator('html')).not.toHaveAttribute('data-cv-active', 'true');
  await page.getByRole('textbox', { name: 'Message ChatGPT' }).fill('Original interface still works.');
  await page.getByRole('button', { name: 'Send message' }).click();
  expect(await page.evaluate(() => window.fixture.sends)).toBe(1);
});


test('home composer docks at the bottom with native input and actions on one row', async ({ page }, testInfo) => {
  await loadFixture(page, 'work-home');
  const form = page.locator('form[data-chatgpt-composer]');
  const geometry = () => page.evaluate(() => {
    const rect = selector => {
      const box = document.querySelector(selector).getBoundingClientRect();
      return { top: box.top, bottom: box.bottom, left: box.left, right: box.right, height: box.height, width: box.width };
    };
    return {
      main: rect('main'), form: rect('form[data-chatgpt-composer]'),
      input: rect('[data-composer-input]'), leading: rect('[data-composer-leading-controls]'),
      trailing: rect('[data-composer-trailing-controls]'), viewportHeight: innerHeight,
    };
  });
  await expect.poll(async () => {
    const layout = await geometry();
    return layout.main.bottom - layout.form.bottom;
  }, { message: 'The home editor must occupy the bottom dock rather than the centered welcome grid' }).toBeLessThanOrEqual(42);
  const layout = await geometry();
  expect(layout.form.bottom).toBeLessThanOrEqual(layout.viewportHeight);
  expect(layout.form.top).toBeGreaterThan(layout.viewportHeight * .75);
  expect(layout.form.height).toBeLessThanOrEqual(90);
  expect(layout.form.width).toBeGreaterThan(layout.main.width * .85);
  const commonRowHeight = Math.min(layout.input.bottom, layout.leading.bottom, layout.trailing.bottom) -
    Math.max(layout.input.top, layout.leading.top, layout.trailing.top);
  expect(commonRowHeight, 'Input, attachment control and send control must share a visible row').toBeGreaterThan(14);
  expect(layout.input.left).toBeGreaterThanOrEqual(layout.leading.right - 2);
  expect(layout.trailing.left).toBeGreaterThanOrEqual(layout.input.right - 2);
  await expect(page.getByRole('heading', { name: 'Como posso ajudar?' })).toBeHidden();
  await expect(page.locator('[data-home-below-composer]')).toBeHidden();
  await expectNoHorizontalPageOverflow(page);
  await page.screenshot({ path: testInfo.outputPath('home-bottom-dock.png'), fullPage: true, caret: 'initial' });

  // Expanding through ordinary typing must retain a readable, bounded editor.
  const editor = page.locator('[data-composer-markdown]');
  await editor.fill(Array.from({ length: 24 }, (_, index) => `Line ${index + 1}: editable native content.`).join('\n'));
  await expect(editor).toBeVisible();
  expect(await editor.evaluate(node => node.scrollHeight > node.clientHeight)).toBe(true);
  const expanded = await form.boundingBox();
  expect(expanded.y + expanded.height).toBeLessThanOrEqual(layout.viewportHeight + 1);
  expect(await page.evaluate(() => window.fixture.editor === document.querySelector('[data-composer-markdown]'))).toBe(true);
});

test('category filters compose with search and disabling restores every native category', async ({ page }) => {
  await loadFixture(page, 'work-home');
  const chips = page.locator('.cv-filters');
  const search = page.getByRole('searchbox', { name: 'Search this list' });
  const project = page.locator('[data-app-action-sidebar-project-row]').getByRole('button', { name: 'Projeto exemplo' });
  const task = page.locator('a[href="/local/fixture-task"]');
  const chat = page.locator('a[href="/c/fixture-beta"]');
  await search.fill('projeto');
  await expect(chat).toBeVisible();
  await expect(project).toBeVisible();
  await expect(task).toBeHidden();
  await chips.getByRole('button', { name: 'Projects', exact: true }).click();
  await expect(chips.getByRole('button', { name: 'Projects', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(project).toBeVisible();
  await expect(chat).toBeHidden();
  await chips.getByRole('button', { name: 'Tasks', exact: true }).click();
  await expect(page.locator('.cv-empty-search')).toBeVisible();
  await search.fill('');
  await expect(task).toBeVisible();
  await expect(project).toBeHidden();
  await expect(chat).toBeHidden();
  await expect(page.locator('.cv-empty-search')).toBeHidden();
  await preferences(page, { enabled: false });
  await expect(task).toBeVisible();
  await expect(project).toBeVisible();
  await expect(chat).toBeVisible();
  await expect(page.locator('[data-cv-filtered]')).toHaveCount(0);
  await preferences(page, { enabled: true });
  await expect(page.locator('.cv-filters').getByRole('button', { name: 'All', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(task).toBeVisible();
  await expect(project).toBeVisible();
  await expect(chat).toBeVisible();
});

test('category chips follow available native rows and recover when a category disappears', async ({ page }) => {
  await loadFixture(page);
  const chips = page.locator('.cv-filters');
  await expect(chips.locator('[data-cv-category="project"]')).toBeHidden();
  await expect(chips.locator('[data-cv-category="task"]')).toBeHidden();
  await page.evaluate(() => {
    const row = document.createElement('div');
    row.setAttribute('data-app-action-sidebar-project-row', '');
    row.id = 'dynamic-project';
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = 'New project';
    row.append(button);
    document.getElementById('history').append(row);
  });
  await chips.getByRole('button', { name: 'Projects', exact: true }).click();
  await expect(page.locator('#dynamic-project > button')).toBeVisible();
  await expect(page.locator('a[href="/c/weekend"]')).toBeHidden();
  await page.evaluate(() => document.getElementById('dynamic-project').remove());
  await expect(chips.locator('[data-cv-category="project"]')).toBeHidden();
  await expect(chips.getByRole('button', { name: 'All', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('a[href="/c/weekend"]')).toBeVisible();
});

test('header menu supports keyboard navigation, actions and Escape focus restoration', async ({ page }) => {
  await loadFixture(page);
  const header = page.locator('.cv-chat-header');
  const trigger = header.locator('.cv-menu-toggle');
  const menu = header.getByRole('menu', { name: 'Conversation options', exact: true });
  const nativeItem = menu.getByRole('menuitem', { name: 'Show ChatGPT controls', exact: true });
  const appearanceItem = menu.getByRole('menuitem', { name: 'Switch light / dark appearance', exact: true });
  const restoreItem = menu.getByRole('menuitem', { name: 'Restore original interface', exact: true });
  await trigger.focus();
  await page.keyboard.press('Enter');
  await expect(menu).toBeVisible();
  await expect(nativeItem).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(appearanceItem).toBeFocused();
  await page.keyboard.press('End');
  await expect(restoreItem).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(nativeItem).toBeFocused();
  await page.keyboard.press('ArrowUp');
  await expect(restoreItem).toBeFocused();
  await page.keyboard.press('Home');
  await expect(nativeItem).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await expect(trigger).toBeFocused();
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await expect(page.locator('#page-header')).toBeVisible();
  await expect(menu).toBeHidden();
  await expect(trigger).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(menu.getByRole('menuitem', { name: 'Hide ChatGPT controls', exact: true })).toBeFocused();
  await page.locator('#prompt-textarea').focus();
  await expect(menu).toBeHidden();
});

test('native dialog editors remain untouched while the main conversation stays themed', async ({ page }) => {
  await loadFixture(page);
  await page.evaluate(() => {
    const dialog = document.createElement('div');
    dialog.id = 'native-editor-dialog';
    dialog.setAttribute('role', 'dialog');
    const form = document.createElement('form');
    form.setAttribute('data-chatgpt-composer', '');
    const editor = document.createElement('div');
    editor.setAttribute('data-composer-markdown', '');
    editor.contentEditable = 'true';
    editor.setAttribute('role', 'textbox');
    editor.setAttribute('aria-label', 'Expanded native editor');
    editor.textContent = 'A native dialog draft.';
    form.append(editor);
    dialog.append(form);
    document.querySelector('main').prepend(dialog);

    // Wait for an independently visible result of the same mutation refresh;
    // otherwise absence assertions could pass before the observer runs.
    const turn = document.createElement('article');
    turn.setAttribute('data-testid', 'conversation-turn-dialog-refresh');
    const response = document.createElement('div');
    response.setAttribute('data-message-author-role', 'assistant');
    response.textContent = 'The main conversation is still available.';
    turn.append(response);
    document.getElementById('transcript').append(turn);
  });
  await expect(page.locator('[data-testid="conversation-turn-dialog-refresh"] [data-message-author-role]'))
    .toHaveAttribute('data-cv-message', 'assistant');
  const dialog = page.locator('#native-editor-dialog');
  const form = dialog.locator('form');
  const editor = dialog.locator('[contenteditable="true"]');
  for (const node of [dialog, form, editor]) {
    await expect(node).not.toHaveAttribute('data-cv-composer', /.*/);
    await expect(node).not.toHaveAttribute('data-cv-composer-container', /.*/);
    await expect(node).not.toHaveAttribute('data-cv-editor', /.*/);
  }
  await expect(editor).toHaveAttribute('aria-label', 'Expanded native editor');
  await expect(editor).toHaveText('A native dialog draft.');
  await expect(page.locator('#prompt-textarea')).toHaveAttribute('data-cv-editor', '');
  await expect(page.locator('#native-composer')).toHaveAttribute('data-cv-composer', '');
  await expect(page.locator('.cv-chat-header')).toHaveCount(1);
  expect(await page.evaluate(() => window.fixture.editor === document.getElementById('prompt-textarea'))).toBe(true);
});

test('active sidebar search updates when native titles change through either text mutation', async ({ page }) => {
  await loadFixture(page);
  const search = page.getByRole('searchbox', { name: 'Search this list' });
  const conversation = page.locator('a[href="/c/weekend"]');
  await search.fill('Weekend');
  await expect(conversation).toBeVisible();
  await expect(page.locator('a[href="/c/algorithms"]')).toBeHidden();
  expect(await conversation.evaluate(node => node.firstChild.nodeType === Node.TEXT_NODE)).toBe(true);

  // Updating Text.nodeValue emits characterData, with no added/removed nodes.
  await conversation.evaluate(node => { node.firstChild.nodeValue = 'Renamed conversation'; });
  await expect(conversation).toHaveText('Renamed conversation');
  await expect(conversation).toBeHidden();

  // Replacing textContent emits a childList containing text nodes only.
  await conversation.evaluate(node => { node.textContent = 'Weekend review'; });
  await expect(conversation).toBeVisible();
  await conversation.evaluate(node => { node.textContent = 'Renamed again'; });
  await expect(conversation).toBeHidden();
  await search.fill('');
  await expect(conversation).toBeVisible();
  await expect(conversation).toHaveText('Renamed again');
  await expect(page.locator('a[href="/c/algorithms"]')).toBeVisible();
});
