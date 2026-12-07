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
  contactName: 'Assistant',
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
    if (/^(?:wallpaper\.svg|combined-icon\.svg|chat-avatars\.png|icon(?:-\d+)?\.(?:svg|png))$/.test(assetName) && fs.existsSync(localAsset)) {
      const contentType = assetName.endsWith('.svg') ? 'image/svg+xml' : assetName.endsWith('.webp') ? 'image/webp' : 'image/png';
      return route.fulfill({ status: 200, path: localAsset, contentType });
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
      getStoredValues: () => clone(values),
    };
  }, {
    initial: { ...defaultSettings, ...options.settings },
    localized: messages,
    failStorage: Boolean(options.failStorage),
  });
  await page.goto('https://chatgpt.com/', { waitUntil: 'domcontentloaded' });
  if (options.beforeTheme) await options.beforeTheme(page);
  await page.evaluate(() => {
    // Preserve references and every original attribute so disabling can be
    // checked against the untouched native page, not a re-created approximation.
    window.__nativeMetadata = {
      title: document.title,
      icons: [...document.querySelectorAll('link[rel~="icon"]')].map(node => ({
        node,
        attributes: [...node.attributes].map(attribute => [attribute.name, attribute.value]).sort(),
      })),
    };
    window.__nativeNodes = [...document.querySelectorAll('*')].map(node => ({
      node,
      attributes: [...node.attributes].map(attribute => [attribute.name, attribute.value]).sort(),
    }));
  });
  await page.addStyleTag({ path: path.join(extension, 'theme.css') });
  for (const script of JSON.parse(fs.readFileSync(path.join(extension, 'manifest.json'), 'utf8')).content_scripts[0].js) {
    await page.addScriptTag({ path: path.join(extension, script) });
  }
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

for (const fixture of ['work-home', 'classic-chat', 'work-thread']) {
  test(`${fixture}: preserves the native editor, form and send handlers`, async ({ page }, testInfo) => {
    await loadFixture(page, fixture);
    const editor = fixture === 'classic-chat'
      ? page.locator('#prompt-textarea')
      : page.locator('[data-composer-markdown][contenteditable="true"]');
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
    await page.locator('.cv-sidebar-tools .cv-menu-toggle').click();
    await page.locator('.cv-sidebar-tools').getByRole('menuitem', { name: 'Show ChatGPT controls', exact: true }).click();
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
    const originalTitle = await page.evaluate(() => window.__nativeMetadata.title);
    const lightColor = await page.locator('.cv-chat-header').evaluate(node => getComputedStyle(node).backgroundColor);
    await preferences(page, { colorScheme: 'dark', contactName: 'Project notes', nativeControls: true });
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
  await expect(response.locator('p')).toHaveText('Here is a streamed response.');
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

for (const readyAttribute of ['contenteditable', 'data-composer-markdown', 'id', 'data-id']) {
  test(`lifecycle: an editor becoming ready through ${readyAttribute} alone activates the theme`, async ({ page }) => {
    await loadFixture(page, 'work-home', { unknown: true, beforeTheme: async page => {
      await page.evaluate(attribute => {
        const old = window.fixture.editor;
        const editor = document.createElement(['id', 'data-id'].includes(attribute) ? 'textarea' : 'div');
        editor.setAttribute('data-lifecycle-editor', '');
        editor.setAttribute('role', 'textbox');
        editor.setAttribute('aria-label', 'Native pending editor');
        if (attribute === 'contenteditable') editor.setAttribute('data-composer-markdown', '');
        if (attribute === 'data-composer-markdown') editor.contentEditable = 'true';
        if (editor.tagName === 'TEXTAREA') editor.value = 'Native draft retained.';
        else editor.textContent = 'Native draft retained.';
        old.replaceWith(editor);
        window.fixture.editor = editor;
      }, readyAttribute);
    }});
    await expect(page.locator('html')).not.toHaveAttribute('data-cv-active', 'true');
    await expect(page.locator('.cv-chat-header')).toHaveCount(0);

    // No child insertion or unrelated mutation may rescue this transition.
    await page.evaluate(attribute => {
      const value = { contenteditable: 'true', 'data-composer-markdown': '', id: 'prompt-textarea', 'data-id': 'root' }[attribute];
      window.fixture.editor.setAttribute(attribute, value);
    }, readyAttribute);
    const editor = page.locator('[data-lifecycle-editor]');
    await expect(page.locator('html')).toHaveAttribute('data-cv-active', 'true');
    await expect(editor).toHaveAttribute('data-cv-editor', '');
    await expect(page.locator('.cv-chat-header')).toHaveCount(1);
    expect(await editor.evaluate(node => node.value ?? node.textContent)).toBe('Native draft retained.');
    expect(await page.evaluate(() => window.fixture.editor === document.querySelector('[data-lifecycle-editor]'))).toBe(true);
    await page.evaluate(() => window.fixture.form.requestSubmit());
    await expect.poll(() => page.evaluate(() => window.fixture.sends)).toBe(1);
  });
}

test('lifecycle: a temporary gap while a recognized conversation remounts keeps its theme', async ({ page }) => {
  await loadFixture(page, 'work-home');
  const duringGap = await page.evaluate(async () => {
    const main = document.querySelector('main');
    const pending = document.createElement('div');
    pending.setAttribute('role', 'status');
    pending.textContent = 'Loading the next conversation';
    main.replaceChildren(pending);
    // Let the mutation debounce complete while the native page has no editor
    // or message. A frame that becomes native here is the reported flicker.
    await new Promise(resolve => setTimeout(resolve, 300));
    return { active: document.documentElement.getAttribute('data-cv-active'), theme: document.documentElement.getAttribute('data-cv-theme') };
  });
  expect(duringGap).toEqual({ active: 'true', theme: 'light' });
  await page.evaluate(() => {
    const main = document.querySelector('main');
    const form = document.createElement('form');
    form.setAttribute('data-chatgpt-composer', '');
    const editor = document.createElement('div');
    editor.setAttribute('data-composer-markdown', '');
    editor.setAttribute('role', 'textbox');
    editor.contentEditable = 'true';
    editor.textContent = 'New native draft';
    form.append(editor);
    main.replaceChildren(form);
    window.__remountedEditor = editor;
  });
  await expect(page.locator('[data-cv-editor]')).toHaveText('New native draft');
  await expect(page.locator('.cv-chat-header')).toHaveCount(1);
  await expect(page.locator('.cv-sidebar-tools')).toHaveCount(1);
  expect(await page.evaluate(() => window.__remountedEditor === document.querySelector('[data-cv-editor]'))).toBe(true);
});

test('lifecycle: native local Work routes stay themed while authentication routes remain native', async ({ page }) => {
  await loadFixture(page, 'work-home');
  const editor = page.locator('[data-composer-markdown]');
  await editor.fill('Draft kept across native route changes.');
  const localState = await page.evaluate(async () => {
    history.pushState({}, '', '/local/fixture-task');
    window.fixture.editor.setAttribute('data-testid', 'native-local-work-editor');
    await new Promise(resolve => setTimeout(resolve, 300));
    return document.documentElement.getAttribute('data-cv-active');
  });
  expect(localState).toBe('true');
  await expect(page.locator('.cv-chat-header')).toHaveCount(1);

  await page.evaluate(() => {
    history.pushState({}, '', '/auth/login');
    window.fixture.editor.setAttribute('data-testid', 'native-auth-editor');
  });
  await expect(page.locator('html')).not.toHaveAttribute('data-cv-active', 'true');
  await expect(page.locator('[data-cv-owned]')).toHaveCount(0);
  await expect(editor).toHaveText('Draft kept across native route changes.');

  await page.evaluate(() => {
    history.replaceState({}, '', '/local/fixture-task');
    window.fixture.editor.setAttribute('data-testid', 'native-returning-work-editor');
  });
  await expect(page.locator('html')).toHaveAttribute('data-cv-active', 'true');
  await expect(page.locator('.cv-chat-header')).toHaveCount(1);
  await page.evaluate(() => window.fixture.form.requestSubmit());
  expect(await page.evaluate(() => window.fixture.sends)).toBe(1);
});

test('lifecycle: replacing the native body reattaches the theme and observes subsequent updates', async ({ page }) => {
  await loadFixture(page, 'work-home');
  await page.evaluate(html => {
    const parsed = new DOMParser().parseFromString(html, 'text/html');
    for (const script of parsed.querySelectorAll('script')) script.remove();
    const next = document.importNode(parsed.body, true);
    const editor = next.querySelector('[data-composer-markdown]');
    const form = editor.closest('form');
    window.__newBody = { body: next, editor, form, sends: 0 };
    form.addEventListener('submit', event => { event.preventDefault(); window.__newBody.sends += 1; });
    document.body.replaceWith(next);
  }, fs.readFileSync(path.join(__dirname, 'fixtures/work-home.html'), 'utf8'));
  await expect(page.locator('[data-cv-main]')).toHaveCount(1);
  await expect(page.locator('.cv-chat-header')).toHaveCount(1);
  await expect(page.locator('.cv-sidebar-tools')).toHaveCount(1);
  await expect(page.locator('[data-cv-editor]')).toBeVisible();
  await page.evaluate(() => {
    const message = document.createElement('div');
    message.setAttribute('data-message-author-role', 'assistant');
    message.setAttribute('data-lifecycle-response', '');
    message.textContent = 'Native update after body replacement.';
    document.querySelector('main').append(message);
    window.__newBody.form.requestSubmit();
  });
  await expect(page.locator('[data-lifecycle-response]')).toHaveAttribute('data-cv-message', 'assistant');
  await expect.poll(() => page.evaluate(() => window.__newBody.sends)).toBe(1);
  expect(await page.evaluate(() => window.__newBody.body === document.body && window.__newBody.editor === document.querySelector('[data-cv-editor]'))).toBe(true);
  await preferences(page, { enabled: false });
  await expect(page.locator('[data-cv-owned]')).toHaveCount(0);
  await expect(page.locator('[data-lifecycle-response]')).not.toHaveAttribute('data-cv-message', /.*/);
  expect(await page.evaluate(() => window.__newBody.editor.isConnected)).toBe(true);
});

test('lifecycle: native removal of owned chrome and root markers repairs once and respects disable', async ({ page }) => {
  await loadFixture(page, 'work-home');
  const editor = page.locator('[data-cv-editor]');
  await editor.fill('Keep this native draft and caret.');
  await editor.focus();
  await page.evaluate(() => {
    window.__lifecycleEditor = document.querySelector('[data-cv-editor]');
  });
  // Repair each removal in isolation: a sidebar mutation must not accidentally
  // rescue an otherwise ignored header or backdrop removal.
  for (const selector of ['.cv-chat-header', '.cv-sidebar-tools', '.cv-backdrop']) {
    await page.locator(selector).evaluate(node => node.remove());
    await expect(page.locator(selector)).toHaveCount(1);
  }
  await page.evaluate(() => {
    for (const name of ['data-cv-active', 'data-cv-theme', 'data-cv-controls']) document.documentElement.removeAttribute(name);
  });
  await expect(page.locator('html')).toHaveAttribute('data-cv-active', 'true');
  await expect(page.locator('html')).toHaveAttribute('data-cv-theme', 'light');
  await expect(page.locator('html')).toHaveAttribute('data-cv-controls', 'false');
  await expect(editor).toHaveText('Keep this native draft and caret.');
  await expect(editor).toBeFocused();
  const stable = await page.evaluate(async () => {
    const header = document.querySelector('.cv-chat-header');
    await new Promise(resolve => setTimeout(resolve, 300));
    return header === document.querySelector('.cv-chat-header') && window.__lifecycleEditor === document.querySelector('[data-cv-editor]');
  });
  expect(stable, 'Repair must not keep recreating owned UI or native editors').toBe(true);

  await preferences(page, { enabled: false });
  await expect(page.locator('[data-cv-owned]')).toHaveCount(0);
  await page.evaluate(async () => {
    document.body.append(document.createElement('div'));
    window.__lifecycleEditor.setAttribute('data-testid', 'native-editor-after-disable');
    await new Promise(resolve => setTimeout(resolve, 300));
  });
  await expect(page.locator('html')).not.toHaveAttribute('data-cv-active', 'true');
  await expect(page.locator('[data-cv-owned]')).toHaveCount(0);
});

test('enabled theme identifies ChatGPT in the tab and restores the latest native SPA title and icon', async ({ page }) => {
  await loadFixture(page);
  expect(await page.evaluate(() => window.__nativeMetadata.title)).toBe('Weekend project – ChatGPT');
  await expect(page).toHaveTitle('ChatGPT');
  await expect(page.locator('link[rel="icon"]')).toHaveAttribute('href', /__chatveil-extension\/assets\/combined-icon\.svg$/);
  await expect(page.locator('link[rel="icon"]')).toHaveAttribute('type', 'image/svg+xml');
  await expect(page.locator('.cv-sidebar-heading h2')).toHaveText('WhatsApp');
  await expect(page.locator('.cv-contact small')).toHaveCount(0);
  await page.evaluate(() => {
    history.pushState({}, '', '/c/new-native-topic');
    document.title = 'New native topic – ChatGPT';
    // A page may update only href, leaving its existing type/sizes unchanged.
    document.querySelector('link[rel="icon"]').setAttribute('href', '/next-icon.png');
  });
  await expect(page).toHaveTitle('ChatGPT');
  await expect(page.locator('link[rel="icon"]')).toHaveAttribute('href', /combined-icon\.svg$/);
  await preferences(page, { enabled: false });
  await expect(page).toHaveTitle('New native topic – ChatGPT');
  await expect(page.locator('link[rel="icon"]')).toHaveAttribute('href', '/next-icon.png');
  await expect(page.locator('link[rel="icon"]')).toHaveAttribute('type', 'image/png');
  await expect(page.locator('link[rel="icon"]')).toHaveAttribute('sizes', '32x32');
  await preferences(page, { enabled: true });
  await expect(page).toHaveTitle('ChatGPT');
  await preferences(page, { enabled: false });
  await expect(page).toHaveTitle('New native topic – ChatGPT');
  await expect(page.locator('link[rel="icon"]')).toHaveAttribute('href', '/next-icon.png');
});

test('temporary tab icon is removed when the native page had no icon', async ({ page }) => {
  await loadFixture(page, 'work-home');
  expect(await page.evaluate(() => window.__nativeMetadata.icons.length)).toBe(0);
  await expect(page.locator('link[rel~="icon"]')).toHaveCount(1);
  await expect(page.locator('link[rel~="icon"]')).toHaveAttribute('href', /combined-icon\.svg$/);
  await preferences(page, { enabled: false });
  await expect(page.locator('link[rel~="icon"]')).toHaveCount(0);
  await expect(page).toHaveTitle('ChatGPT');
});

test('sidebar search filters native chats, Work tasks and projects without removing them', async ({ page }) => {
  await loadFixture(page, 'work-home');
  const search = page.getByRole('searchbox', { name: 'Search or start a new chat' });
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
  const search = page.getByRole('searchbox', { name: 'Search or start a new chat' });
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
    const search = page.getByRole('searchbox', { name: 'Search or start a new chat' });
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
  const search = page.getByRole('searchbox', { name: 'Search or start a new chat' });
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

test('app menu supports keyboard navigation, actions and Escape focus restoration', async ({ page }) => {
  await loadFixture(page);
  const header = page.locator('.cv-sidebar-tools');
  const trigger = header.locator('.cv-menu-toggle');
  const menu = header.getByRole('menu', { name: 'App and conversation list options', exact: true });
  const nativeItem = menu.getByRole('menuitem', { name: 'Show ChatGPT controls', exact: true });
  const appearanceItem = menu.getByRole('menuitem', { name: 'Switch light / dark appearance', exact: true });
  const restoreItem = menu.getByRole('menuitem', { name: 'Restore original interface', exact: true });
  await trigger.focus();
  await page.keyboard.press('Enter');
  await expect(menu).toBeVisible();
  await expect(nativeItem).toBeFocused();
  await nativeItem.evaluate(item => { window.fixture.controlsMenuItem = item; });
  // Settings can change from the extension popup while this menu stays open.
  // Its caption and callback must describe the same current operation.
  await preferences(page, { nativeControls: true });
  const hideNativeItem = menu.getByRole('menuitem', { name: 'Hide ChatGPT controls', exact: true });
  await expect(hideNativeItem).toBeFocused();
  expect(await hideNativeItem.evaluate(item => item === window.fixture.controlsMenuItem)).toBe(true);
  await preferences(page, { nativeControls: false });
  await expect(nativeItem).toBeFocused();
  expect(await nativeItem.evaluate(item => item === window.fixture.controlsMenuItem)).toBe(true);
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

test('app and chat menus are distinct and hidden native model actions open at a usable anchor', async ({ page }) => {
  await loadFixture(page, 'classic-chat', { beforeTheme: async page => page.evaluate(() => {
    const model = document.getElementById('model-picker');
    window.fixture.model = model;
    window.fixture.modelClicks = 0;
    model.setAttribute('aria-haspopup', 'menu');
    model.setAttribute('aria-expanded', 'false');
    model.addEventListener('click', () => {
      window.fixture.modelClicks += 1;
      const rect = model.getBoundingClientRect();
      window.fixture.nativeAnchor = { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
      model.setAttribute('aria-expanded', 'true');
      const menu = document.createElement('div');
      menu.id = 'native-model-options'; menu.setAttribute('role', 'menu');
      menu.style.cssText = `position:fixed;left:${rect.left}px;top:${rect.bottom}px;background:white;padding:10px;z-index:5000`;
      const choice = document.createElement('button'); choice.type = 'button'; choice.textContent = 'Native model choice'; choice.setAttribute('role', 'menuitem');
      choice.addEventListener('click', () => { window.fixture.selectedModel = true; model.setAttribute('aria-expanded', 'false'); menu.remove(); });
      menu.append(choice); document.body.append(menu); choice.focus();
    });
    const search = document.querySelector('[aria-label="Native search"]');
    search.setAttribute('data-initial-home-action', 'search');
    window.fixture.nativeSearchClicks = 0;
    search.addEventListener('click', () => { window.fixture.nativeSearchClicks += 1; });
  }) });
  const chatMenu = page.locator('.cv-chat-header [role="menu"]');
  await page.locator('.cv-chat-header .cv-menu-toggle').click();
  await expect(chatMenu.getByRole('menuitem', { name: 'ChatGPT model', exact: true })).toBeVisible();
  await expect(chatMenu.getByRole('menuitem', { name: 'Share chat', exact: true })).toBeVisible();
  await expect(chatMenu.getByRole('menuitem', { name: 'Show ChatGPT controls', exact: true })).toHaveCount(0);
  const choice = chatMenu.getByRole('menuitem', { name: 'ChatGPT model', exact: true });
  const anchor = await choice.boundingBox();
  await choice.click();
  await expect(page.locator('#native-model-options')).toBeVisible();
  const native = await page.evaluate(() => window.fixture.nativeAnchor);
  expect(native.width).toBeGreaterThan(100);
  expect(Math.abs(native.x - anchor.x)).toBeLessThanOrEqual(2);
  expect(Math.abs(native.y - anchor.y)).toBeLessThanOrEqual(2);
  await expect(page.locator('html')).toHaveAttribute('data-cv-controls', 'false');
  await page.getByRole('menuitem', { name: 'Native model choice', exact: true }).click();
  expect(await page.evaluate(() => window.fixture.modelClicks)).toBe(1);
  expect(await page.evaluate(() => window.fixture.selectedModel)).toBe(true);
  await expect(page.locator('[data-cv-action-host], [data-cv-action-anchor]')).toHaveCount(0);
  await expect(page.locator('#page-header')).toBeHidden();
  // The same action remains native when the underlying controls are visible.
  // Returning keyboard focus after simple actions must not steal popup focus.
  await preferences(page, { nativeControls: true });
  await page.locator('.cv-chat-header .cv-menu-toggle').click();
  await choice.click();
  await expect(page.getByRole('menuitem', { name: 'Native model choice', exact: true })).toBeFocused();
  await page.keyboard.press('Enter');
  expect(await page.evaluate(() => window.fixture.modelClicks)).toBe(2);
  await preferences(page, { nativeControls: false });
  await page.evaluate(() => {
    const summary = document.createElement('button'); summary.type = 'button'; summary.setAttribute('aria-label', 'Summary'); summary.setAttribute('data-thread-summary-panel-toggle', 'true');
    summary.addEventListener('click', () => setTimeout(() => {
      const panel = document.createElement('aside'); panel.setAttribute('data-summary-panel-variant', 'summary');
      panel.style.cssText = 'position:fixed;right:20px;top:120px;background:white;padding:20px;z-index:1000';
      const close = document.createElement('button'); close.type = 'button'; close.textContent = 'Close native summary'; close.addEventListener('click', () => panel.remove());
      panel.append(close); document.querySelector('main').append(panel);
    }, 0));
    document.getElementById('page-header').append(summary);
  });
  await page.locator('.cv-chat-header .cv-menu-toggle').click();
  await chatMenu.getByRole('menuitem', { name: 'Summary', exact: true }).click();
  await expect(page.locator('[data-summary-panel-variant="summary"]')).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-cv-controls', 'false');
  await page.getByRole('button', { name: 'Close native summary', exact: true }).click();
  const app = page.locator('.cv-sidebar-tools');
  await app.locator('.cv-menu-toggle').click();
  await expect(app.getByRole('menuitem', { name: 'Native search', exact: true })).toBeVisible();
  await expect(app.getByRole('menuitem', { name: 'Show ChatGPT controls', exact: true })).toBeVisible();
  await expect(app.getByRole('menuitem', { name: 'ChatGPT model', exact: true })).toHaveCount(0);
  await app.getByRole('menuitem', { name: 'Native search', exact: true }).click();
  expect(await page.evaluate(() => window.fixture.nativeSearchClicks)).toBe(1);
  await page.locator('#prompt-textarea').click();
  await expect(page.locator('[data-cv-action-host], [data-cv-action-anchor]')).toHaveCount(0);
  await preferences(page, { enabled: false });
  expect(await page.evaluate(() => window.fixture.model === document.getElementById('model-picker'))).toBe(true);
  await expect(page.locator('#page-header')).toBeVisible();
});

test('header search finds loaded conversation messages independently of the sidebar filter', async ({ page }) => {
  await loadFixture(page, 'classic-chat');
  await page.locator('.cv-conversation-search').click();
  const search = page.locator('.cv-find-input');
  await expect(search).toBeFocused();
  await search.fill('weekend');
  await expect(page.locator('.cv-find-count')).toHaveText('1 of 2');
  await expect(page.locator('[data-cv-search-current]')).toHaveCount(1);
  await expect(page.locator('.cv-search')).toHaveValue('');
  await page.getByRole('button', { name: 'Next match', exact: true }).click();
  await expect(page.locator('.cv-find-count')).toHaveText('2 of 2');
  await search.fill('a word absent from the conversation');
  await expect(page.locator('.cv-find-count')).toHaveText('No matches');
  await expect(page.getByRole('button', { name: 'Next match', exact: true })).toBeDisabled();
  await page.locator('[data-message-author-role="assistant"] p').first().evaluate(node => { node.firstChild.nodeValue += ' a word absent from the conversation'; });
  await expect(page.locator('.cv-find-count')).toHaveText('1 of 1');
  await expect(page.getByRole('button', { name: 'Next match', exact: true })).toBeEnabled();
  await search.press('Escape');
  await expect(page.locator('.cv-find-panel')).toBeHidden();
  await expect(page.locator('.cv-conversation-search')).toBeFocused();
  await expect(page.locator('[data-cv-search-current]')).toHaveCount(0);
});

test('reference icons stay transparent and bottom-aligned in a multiline composer and centered in the rail', async ({ page }, testInfo) => {
  await loadFixture(page, 'work-thread', { settings: { colorScheme: 'dark' } });
  const editor = page.locator('[data-composer-markdown]');
  await editor.fill('First line of the draft.\nSecond line of the draft.\nThird line of the draft.\nFourth line of the draft.');
  const geometry = await page.evaluate(() => {
    const rect = node => { const r = node.getBoundingClientRect(); return {x:r.x,y:r.y,width:r.width,height:r.height,bottom:r.bottom}; };
    const form = document.querySelector('[data-cv-composer]');
    const controls = [...form.querySelectorAll('[data-cv-icon-control], .cv-emoji-button')];
    const rail = document.querySelector('[data-cv-rail]');
    const rr = rail.getBoundingClientRect();
    return {
      form: rect(form), editor: rect(document.querySelector('[data-cv-editor]')),
      controls: controls.map(node => ({...rect(node),background:getComputedStyle(node).backgroundColor,icon:node.querySelector('[data-cv-icon]')?.getAttribute('data-cv-icon'),glyph:rect(node.querySelector('.cv-replacement-glyph > svg') || node.querySelector(':scope > svg'))})),
      railCenters:[...rail.querySelectorAll('button,a')].map(node => {const r=node.getBoundingClientRect();return Math.abs(r.x+r.width/2-rr.x-rr.width/2);}),
      selectedGlyphCenter: (() => {
        const selected = rail.querySelector('[data-sidebar-destination="builtin:home"]');
        const button = selected.getBoundingClientRect();
        const glyph = selected.querySelector('.cv-replacement-glyph > svg').getBoundingClientRect();
        return {x:Math.abs(glyph.x+glyph.width/2-button.x-button.width/2),y:Math.abs(glyph.y+glyph.height/2-button.y-button.height/2)};
      })(),
      trailingBackground:getComputedStyle(form.querySelector('[data-composer-trailing-controls]')).backgroundColor,
    };
  });
  expect(geometry.form.height).toBeGreaterThan(75);
  expect(geometry.controls.some(control => control.icon === 'attach')).toBe(true);
  expect(geometry.controls.some(control => control.icon === 'emoji')).toBe(true);
  expect(geometry.controls.some(control => control.icon === 'send')).toBe(true);
  for (const control of geometry.controls) {
    expect(control.width).toBeCloseTo(40, 0);
    expect(control.height).toBeCloseTo(40, 0);
    expect(control.glyph.width).toBeCloseTo(24, 0);
    expect(control.glyph.height).toBeCloseTo(24, 0);
    expect(Math.abs(control.bottom - geometry.form.bottom + 6)).toBeLessThanOrEqual(2);
    if (control.icon !== 'send') expect(control.background).toBe('rgba(0, 0, 0, 0)');
  }
  expect(geometry.trailingBackground).toBe('rgba(0, 0, 0, 0)');
  expect(geometry.railCenters.every(delta => delta <= 1)).toBe(true);
  expect(geometry.selectedGlyphCenter.x, 'Center the visible glyph, not only its button').toBeLessThanOrEqual(1);
  expect(geometry.selectedGlyphCenter.y).toBeLessThanOrEqual(1);
  await expectNoHorizontalPageOverflow(page);
  await page.screenshot({ path: testInfo.outputPath('multiline-composer-dark.png'), fullPage: true });
});

test('reference heading, search surface and filter weight retain their measured geometry', async ({ page }) => {
  await loadFixture(page, 'work-thread', { settings: { colorScheme: 'dark' } });
  const heading = page.locator('.cv-sidebar-heading h2');
  await expect(heading).toBeVisible();
  await expect(heading).toHaveText('WhatsApp');
  await expect(page.locator('.cv-sidebar-heading svg.cv-wordmark')).toHaveCount(0);
  await expect(page.locator('.cv-search')).toHaveCSS('background-color', 'rgba(255, 255, 255, 0.1)');
  const weights = await page.locator('.cv-filter').evaluateAll(nodes => nodes.map(node => getComputedStyle(node).fontWeight));
  expect(weights.length).toBeGreaterThan(1);
  expect(weights.every(weight => weight === '600')).toBe(true);
  await preferences(page, { colorScheme: 'light' });
  await expect(page.locator('.cv-search')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0.05)');
});

test('v0.7: native processing uses static typing and scheduled clocks sit on the avatar', async ({ page }) => {
  await loadFixture(page, 'work-thread', { beforeTheme: async page => page.evaluate(() => {
    const alpha = document.querySelector('[data-sidebar-archive-chatgpt-id="fixture-alpha"]');
    const progressShell = document.createElement('span');
    progressShell.id = 'native-processing-shell';
    const progress = document.createElement('span');
    progress.id = 'native-processing'; progress.setAttribute('role', 'status'); progress.setAttribute('aria-label', 'Processando');
    progress.style.cssText = 'display:inline-flex;width:20px;height:20px';
    const spinner = document.createElement('span'); spinner.setAttribute('data-loading-indicator', ''); spinner.textContent = '◌';
    progress.append(spinner); progressShell.append(progress); alpha.append(progressShell);
    const beta = document.querySelector('[data-sidebar-archive-chatgpt-id="fixture-beta"]');
    beta.setAttribute('data-updated-at', '2026-12-06T18:30:00.000Z');
    const scheduleShell = document.createElement('div');
    scheduleShell.id = 'native-schedule-shell'; scheduleShell.style.cssText = 'position:absolute;right:0;top:0';
    const link = document.createElement('a'); link.href = '/c/fixture-beta'; link.tabIndex = -1; link.setAttribute('aria-hidden', 'true');
    const clock = document.createElement('span'); clock.id = 'native-schedule'; clock.setAttribute('role', 'img'); clock.setAttribute('aria-label', 'Tarefa agendada na nuvem');
    clock.style.cssText = 'display:inline-flex;width:16px;height:16px';
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('viewBox', '0 0 24 24');
    const circle = document.createElementNS(svg.namespaceURI, 'circle');
    for (const [name, value] of Object.entries({cx:'12',cy:'12',r:'8',fill:'none',stroke:'currentColor'})) circle.setAttribute(name, value);
    svg.append(circle); clock.append(svg); link.append(clock); scheduleShell.append(link); beta.append(scheduleShell);
    window.fixture.processing = {progress, progressShell, clock, scheduleShell};
  }) });
  const alpha = page.locator('[data-sidebar-archive-chatgpt-id="fixture-alpha"]');
  const beta = page.locator('[data-sidebar-archive-chatgpt-id="fixture-beta"]');
  const typing = alpha.locator('span.cv-typing');
  const headerTyping = page.locator('.cv-contact > span.cv-typing');
  await expect(typing).toBeVisible();
  await expect(typing.locator('.cv-typing-label')).toHaveText('typing…');
  await expect(typing.locator('.cv-typing-dots')).toBeHidden();
  await expect(typing).toHaveCSS('font-weight', '600');
  await expect(typing).toHaveCSS('animation-name', 'none');
  await expect(headerTyping).toBeVisible();
  await expect(headerTyping.locator('.cv-typing-dots')).toBeHidden();
  await expect(headerTyping).toHaveCSS('font-weight', '600');
  await expect(headerTyping).toHaveCSS('animation-name', 'none');
  await expect(page.locator('#native-processing')).toBeHidden();
  await expect(beta.locator('.cv-typing')).toHaveCount(0);
  await expect(page.locator('#native-schedule')).toBeHidden();
  await expect(beta.locator('.cv-avatar-clock')).toBeVisible();
  await beta.hover();
  const clockGeometry = await beta.evaluate(row => {
    const rect = node => { const r = node.getBoundingClientRect(); return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height}; };
    return {clock:rect(row.querySelector('.cv-avatar-clock')),avatar:rect(row.querySelector('.cv-row-avatar')),time:rect(row.querySelector('.cv-row-time'))};
  });
  expect(clockGeometry.clock.width).toBeCloseTo(24, 1);
  expect(clockGeometry.clock.height).toBeCloseTo(24, 1);
  expect(clockGeometry.clock.right - clockGeometry.avatar.right).toBeCloseTo(2, 1);
  expect(clockGeometry.clock.bottom - clockGeometry.avatar.bottom).toBeCloseTo(2, 1);
  expect(clockGeometry.clock.left).toBeLessThan(clockGeometry.avatar.right);
  expect(clockGeometry.clock.right).toBeLessThan(clockGeometry.time.left);
  await expect(beta.locator('.cv-row-time')).toHaveAttribute('datetime', '2026-12-06T18:30:00.000Z');

  // Switching native selection must not make an unrelated running row type in the header.
  await page.evaluate(() => {
    document.querySelector('a[href="/c/fixture-alpha"]').removeAttribute('aria-current');
    document.querySelector('[data-sidebar-archive-chatgpt-id="fixture-beta"] [data-thread-title-trigger] a').setAttribute('aria-current', 'page');
    history.replaceState({}, '', '/c/fixture-beta'); window.dispatchEvent(new PopStateEvent('popstate'));
  });
  await expect(headerTyping).toHaveCount(0);
  await expect(typing).toBeVisible();
  await page.evaluate(() => window.fixture.processing.progress.remove());
  await expect(typing).toHaveCount(0);
  await expect(alpha).not.toHaveAttribute('data-cv-row-typing', /.*/);
  await page.evaluate(() => window.fixture.processing.progressShell.append(window.fixture.processing.progress));
  await expect(typing).toBeVisible();
  await expect(headerTyping).toHaveCount(0);
  await page.evaluate(() => {
    document.querySelector('[data-sidebar-archive-chatgpt-id="fixture-beta"] [data-thread-title-trigger] a').removeAttribute('aria-current');
    document.querySelector('a[href="/c/fixture-alpha"]').setAttribute('aria-current', 'page');
    history.replaceState({}, '', '/c/fixture-alpha'); window.dispatchEvent(new PopStateEvent('popstate'));
  });
  await expect(headerTyping).toBeVisible();
  await preferences(page, { enabled: false });
  await expect(page.locator('.cv-typing')).toHaveCount(0);
  await expect(page.locator('#native-processing')).toBeVisible();
  await expect(page.locator('#native-schedule')).toBeVisible();
  expect(await page.evaluate(() => window.fixture.processing.progress === document.getElementById('native-processing') && window.fixture.processing.clock === document.getElementById('native-schedule'))).toBe(true);
  const changed = await page.evaluate(() => window.__nativeNodes.filter(({node}) => node.id.startsWith('native-process') || node.id.startsWith('native-schedule')).flatMap(({node,attributes}) => {
    const actual = [...node.attributes].map(a => [a.name, a.value]).sort();
    return JSON.stringify(actual) === JSON.stringify(attributes) ? [] : [{id:node.id,before:attributes,after:actual}];
  }));
  expect(changed, 'Original progress and schedule nodes retain their attributes').toEqual([]);
});

test('v0.7: native unread counts, unknown markers, preview checks and hidden pin controls remain truthful and reversible', async ({ page }) => {
  await loadFixture(page, 'work-thread', { settings: {colorScheme:'dark'}, beforeTheme: async page => page.evaluate(() => {
    const beta = document.querySelector('[data-sidebar-archive-chatgpt-id="fixture-beta"]');
    beta.setAttribute('data-unread-count', '3');
    beta.setAttribute('data-updated-at', '2026-12-06T18:30:00.000Z');
    const badge = document.createElement('span'); badge.id = 'native-unread-count'; badge.setAttribute('role', 'status');
    badge.setAttribute('data-unread-count', '3'); badge.setAttribute('aria-label', '3 unread messages'); badge.textContent = '3'; beta.append(badge);
    const pin = document.createElement('button'); pin.type = 'button'; pin.id = 'native-hover-pin'; pin.setAttribute('aria-label', 'Fixar chat'); pin.textContent = 'Pin'; beta.append(pin);
    window.fixture.unreadBadge = badge; window.fixture.pin = pin; window.fixture.pinClicks = 0;
    pin.addEventListener('click', () => { window.fixture.pinClicks += 1; });
    const gamma = document.querySelector('[data-sidebar-archive-chatgpt-id="fixture-gamma"]');
    gamma.setAttribute('data-last-message-role', 'user');
    const subtitle = document.createElement('span'); subtitle.setAttribute('data-sidebar-item-description', ''); subtitle.textContent = 'A native sent planning note.'; gamma.append(subtitle);
  }) });
  const beta = page.locator('[data-sidebar-archive-chatgpt-id="fixture-beta"]');
  const badge = beta.locator(':scope > .cv-unread-badge');
  const gamma = page.locator('[data-sidebar-archive-chatgpt-id="fixture-gamma"]');
  await expect(badge).toHaveText('3');
  await expect(badge).toHaveAttribute('data-cv-count', '3');
  await expect(badge).toHaveCSS('background-color', 'rgb(33, 192, 99)');
  await expect(beta.locator('.cv-row-time')).toHaveCSS('font-weight', '600');
  await expect(page.locator('#native-unread-count')).toBeHidden();
  await expect(gamma.locator('.cv-preview-text')).toHaveText('A native sent planning note.');
  await expect(gamma.locator('.cv-preview-checks')).toBeVisible();
  await expect(gamma.locator('.cv-preview-checks')).toHaveAttribute('aria-hidden', 'true');
  await expect(gamma.locator('.cv-preview-checks svg')).toHaveCSS('width', '18px');
  await expect(page.locator('[data-sidebar-archive-chatgpt-id="fixture-alpha"] .cv-preview-checks')).toBeHidden();
  await beta.hover();
  await expect(page.locator('#native-hover-pin')).toBeHidden();
  await expect(beta.locator('[data-cv-row-menu-control]')).toBeVisible();
  const geometry = await beta.evaluate(row => {
    const rect = selector => { const r = row.querySelector(selector).getBoundingClientRect(); return {left:r.left,right:r.right,top:r.top,bottom:r.bottom}; };
    return {badge:rect('.cv-unread-badge'),time:rect('.cv-row-time'),menu:rect('[data-cv-row-menu-control]'),preview:rect('.cv-preview-text')};
  });
  expect(geometry.badge.top).toBeGreaterThanOrEqual(geometry.time.bottom + 2);
  expect(geometry.badge.right).toBeLessThanOrEqual(geometry.menu.left - 2);
  expect(geometry.preview.right).toBeLessThanOrEqual(geometry.badge.left - 2);

  await page.evaluate(() => {
    document.querySelector('[data-sidebar-archive-chatgpt-id="fixture-beta"]').setAttribute('data-unread-count', '0');
    window.fixture.unreadBadge.setAttribute('data-unread-count', '0');
    window.fixture.unreadBadge.setAttribute('aria-label', '0 unread messages');
    document.querySelector('[data-sidebar-archive-chatgpt-id="fixture-gamma"]').setAttribute('data-last-message-role', 'assistant');
  });
  await expect(badge).toHaveCount(0);
  await expect(beta).not.toHaveAttribute('data-cv-unread', /.*/);
  await expect(gamma.locator('.cv-preview-checks')).toBeHidden();
  await page.evaluate(() => {
    document.querySelector('[data-sidebar-archive-chatgpt-id="fixture-beta"]').removeAttribute('data-unread-count');
    window.fixture.unreadBadge.removeAttribute('data-unread-count');
    window.fixture.unreadBadge.setAttribute('aria-label', 'Unread conversation');
  });
  await expect(badge).toHaveAttribute('data-cv-count', 'unknown');
  await expect(badge).toHaveText('');
  await expect(badge).toHaveCSS('width', '10px');
  await page.evaluate(() => { window.fixture.unreadBadge.hidden = true; });
  await expect(badge).toHaveCount(0);
  await page.evaluate(() => {
    window.fixture.unreadBadge.hidden = false;
    window.fixture.unreadBadge.setAttribute('data-unread-count', '120');
    window.fixture.unreadBadge.setAttribute('aria-label', '120 unread messages');
  });
  await expect(badge).toHaveText('99+');
  await expect(badge).toHaveAttribute('aria-label', /120/);
  await preferences(page, { enabled:false });
  await expect(page.locator('.cv-unread-badge, .cv-row-preview')).toHaveCount(0);
  await expect(page.locator('#native-unread-count')).toBeVisible();
  await expect(page.locator('#native-hover-pin')).toBeVisible();
  await page.locator('#native-hover-pin').click();
  expect(await page.evaluate(() => window.fixture.pinClicks)).toBe(1);
  expect(await page.evaluate(() => window.fixture.unreadBadge === document.getElementById('native-unread-count') && window.fixture.pin === document.getElementById('native-hover-pin'))).toBe(true);
});

test('v0.7: only observed background completions add local unread activity and viewing the latest response clears it', async ({ page }) => {
  await loadFixture(page, 'work-thread');
  const beta = page.locator('[data-sidebar-archive-chatgpt-id="fixture-beta"]');
  const badge = beta.locator('.cv-unread-badge');
  await expect(page.locator('.cv-unread-badge')).toHaveCount(0);
  await beta.evaluate(row => {
    row.setAttribute('data-updated-at', '2026-12-06T19:30:00Z');
    row.querySelector('[data-thread-title]').textContent = 'Renamed native conversation';
  });
  await expect(beta.locator('.cv-row-time')).toHaveAttribute('datetime', '2026-12-06T19:30:00.000Z');
  await expect(badge).toHaveCount(0);
  // A short native spinner remount is not a completed response.
  await beta.evaluate(row => row.setAttribute('data-sidebar-indicator', 'working'));
  await expect(beta.locator('.cv-typing')).toBeVisible();
  await beta.evaluate(row => row.removeAttribute('data-sidebar-indicator'));
  await expect(beta).not.toHaveAttribute('data-cv-row-typing', /.*/);
  await beta.evaluate(row => row.setAttribute('data-sidebar-indicator', 'working'));
  await expect(beta.locator('.cv-typing')).toBeVisible();
  await page.waitForTimeout(450);
  await expect(badge).toHaveCount(0);
  for (const count of ['1','2']) {
    await beta.evaluate(row => row.setAttribute('data-sidebar-indicator', 'working'));
    await expect(beta.locator('.cv-typing')).toBeVisible();
    await expect(beta.locator('.cv-preview-checks')).toBeHidden();
    await beta.evaluate(row => row.removeAttribute('data-sidebar-indicator'));
    await expect(badge).toHaveText(count);
  }
  await beta.evaluate(row => row.setAttribute('data-updated-at', '2026-12-06T19:31:00Z'));
  await expect(beta.locator('.cv-row-time')).toHaveAttribute('datetime', '2026-12-06T19:31:00.000Z');
  await expect(badge).toHaveText('2');
  // An explicit original zero is authoritative over the session fallback.
  await beta.evaluate(row => row.setAttribute('data-unread-count', '0'));
  await expect(badge).toHaveCount(0);
  await beta.evaluate(row => row.removeAttribute('data-unread-count'));
  await expect(badge).toHaveCount(0);
  await beta.evaluate(row => row.setAttribute('data-sidebar-indicator', 'working'));
  await expect(beta.locator('.cv-typing')).toBeVisible();
  await beta.evaluate(row => row.removeAttribute('data-sidebar-indicator'));
  await expect(badge).toHaveText('1');
  await page.evaluate(() => {
    document.querySelector('a[href="/c/fixture-alpha"]').removeAttribute('aria-current');
    document.querySelector('[data-sidebar-archive-chatgpt-id="fixture-beta"] [data-thread-title-trigger] a').setAttribute('aria-current', 'page');
    history.replaceState({}, '', '/c/fixture-beta');
    [...document.querySelectorAll('[data-chatgpt-assistant-response]')].at(-1).scrollIntoView({block:'center'});
    window.dispatchEvent(new PopStateEvent('popstate'));
  });
  await expect(page.locator('.cv-contact-name')).toHaveText('Renamed native conversation');
  await expect(badge).toHaveCount(0);
  await beta.evaluate(row => row.setAttribute('data-sidebar-indicator', 'working'));
  await expect(beta.locator('.cv-typing')).toBeVisible();
  await beta.evaluate(row => row.removeAttribute('data-sidebar-indicator'));
  await expect(beta).not.toHaveAttribute('data-cv-row-typing', /.*/);
  await expect(badge).toHaveCount(0);
  const stored = await page.evaluate(() => window.__chatveilTest.getStoredValues());
  expect(Object.keys(stored)).toEqual(['chatveilSettings']);
  expect(Object.keys(stored.chatveilSettings).sort()).toEqual(['colorScheme','contactName','enabled','nativeControls']);
});

test.describe('sidebar calendar labels', () => {
  test.use({timezoneId:'America/Sao_Paulo',locale:'en-US'});
  test('v0.7: sidebar labels follow local calendar days while original datetimes and message clock times stay unchanged', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-12-07T15:30:00.000Z'));
    const dates = {
      'fixture-alpha':'2026-12-07T15:00:00.000Z',
      'fixture-beta':'2026-12-06T22:00:00.000Z',
      'fixture-gamma':'2026-12-05T15:00:00.000Z',
      'fixture-delta':'2026-11-30T15:00:00.000Z',
    };
    await loadFixture(page, 'work-thread', {beforeTheme: async page => page.evaluate(dates => {
      for (const [id, value] of Object.entries(dates)) document.querySelector(`[data-sidebar-archive-chatgpt-id="${id}"]`).setAttribute('data-updated-at',value);
      document.querySelector('[data-user-message-bubble]').setAttribute('data-created-at','2026-12-05T18:04:00.000Z');
    },dates)});
    const time = id => page.locator(`[data-sidebar-archive-chatgpt-id="${id}"] > .cv-row-time`);
    await expect(time('fixture-alpha')).toHaveText('12:00');
    await expect(time('fixture-beta')).toHaveText('Yesterday');
    await expect(time('fixture-gamma')).toHaveText('Saturday');
    await expect(time('fixture-delta')).toHaveText('30/11/2026');
    const messageTime = page.locator('[data-user-message-bubble]').first().locator('.cv-message-time');
    await expect(messageTime).toHaveText('15:04');
    for (const [id, value] of Object.entries(dates)) await expect(time(id)).toHaveAttribute('datetime',value);

    await page.clock.setFixedTime(new Date('2026-12-08T15:30:00.000Z'));
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await expect(time('fixture-alpha')).toHaveText('Yesterday');
    await expect(time('fixture-beta')).toHaveText('Sunday');
    await expect(messageTime).toHaveText('15:04');
    for (const [id, value] of Object.entries(dates)) await expect(time(id)).toHaveAttribute('datetime',value);
  });
});

test('v0.7: navigating away from a global Stop signal does not fabricate unread activity in either transition order', async ({ page }) => {
  await loadFixture(page,'work-thread');
  const alpha=page.locator('[data-sidebar-archive-chatgpt-id="fixture-alpha"]');
  const beta=page.locator('[data-sidebar-archive-chatgpt-id="fixture-beta"]');
  const setGenerating=async active=>page.evaluate(active=>{
    const button=document.querySelector('[data-cv-composer] button[aria-label="Enviar"], [data-cv-composer] button[data-testid="stop-button"]');
    button.type=active?'button':'submit';button.setAttribute('aria-label',active?'Stop generating':'Enviar');
    if(active)button.setAttribute('data-testid','stop-button');else button.removeAttribute('data-testid');
  },active);
  const navigate=async (id,removeStop=false)=>page.evaluate(({id,removeStop})=>{
    for(const node of document.querySelectorAll('[aria-current="page"]'))node.removeAttribute('aria-current');
    document.querySelector(`[data-sidebar-archive-chatgpt-id="${id}"] [data-thread-title-trigger] a`).setAttribute('aria-current','page');
    history.replaceState({},'',`/c/${id}`);
    if(removeStop){const button=document.querySelector('[data-testid="stop-button"]');button.type='submit';button.setAttribute('aria-label','Enviar');button.removeAttribute('data-testid');}
    window.dispatchEvent(new PopStateEvent('popstate'));
  },{id,removeStop});

  await setGenerating(true);
  await expect(alpha.locator('.cv-typing')).toBeVisible();
  await navigate('fixture-beta',true);
  await expect(alpha).not.toHaveAttribute('data-cv-row-typing',/.*/);
  await page.waitForTimeout(550);
  await expect(alpha.locator('.cv-unread-badge')).toHaveCount(0);

  // Stop->Send first can schedule a debounce before navigation is observed.
  await navigate('fixture-alpha');
  await setGenerating(true);
  await expect(alpha.locator('.cv-typing')).toBeVisible();
  await setGenerating(false);
  await expect(alpha).not.toHaveAttribute('data-cv-row-typing',/.*/);
  await navigate('fixture-beta');
  await page.waitForTimeout(550);
  await expect(alpha.locator('.cv-unread-badge')).toHaveCount(0);

  // A pending completion from the row's own indicator remains valid across
  // navigation, unlike a composer-wide Stop signal with no row evidence.
  await beta.evaluate(row=>row.setAttribute('data-sidebar-indicator','working'));
  await expect(beta.locator('.cv-typing')).toBeVisible();
  await beta.evaluate(row=>row.removeAttribute('data-sidebar-indicator'));
  await expect(beta).not.toHaveAttribute('data-cv-row-typing',/.*/);
  await navigate('fixture-alpha');
  await expect(beta.locator('.cv-unread-badge')).toHaveText('1');
});

test('open message menus follow native availability and labels without replacing items or stealing focus', async ({ page }) => {
  await loadFixture(page, 'classic-chat', { beforeTheme: async page => page.evaluate(() => {
    const copy = document.querySelector('[aria-label="Copy response"]');
    for (const action of copy.parentElement.querySelectorAll('button')) action.disabled = true;
    window.fixture.liveCopy = copy;
    window.fixture.liveRetry = copy.parentElement.querySelector('[aria-label="Try again"]');
  }) });
  const trigger = page.locator('[data-message-author-role="assistant"]').first().locator(':scope > .cv-message-menu-button');
  await trigger.focus();
  await trigger.press('Enter');
  const menu = page.locator('body > .cv-message-menu');
  const copy = menu.getByRole('menuitem', { name: 'Copy response', exact: true });
  await expect(copy).toBeDisabled();
  await expect(menu).toBeFocused();
  await copy.evaluate(item => { window.fixture.liveMenuItem = item; });
  await page.evaluate(() => { window.fixture.liveCopy.disabled = false; });
  await expect(copy).toBeEnabled();
  await expect(menu).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(copy).toBeFocused();

  await page.evaluate(() => window.fixture.liveCopy.setAttribute('aria-disabled', 'true'));
  await expect(copy).toBeDisabled();
  await expect(menu).toBeFocused();
  await page.evaluate(() => {
    window.fixture.liveCopy.removeAttribute('aria-disabled');
    window.fixture.liveRetry.disabled = false;
  });
  await expect(copy).toBeEnabled();
  await expect(menu).toBeFocused();
  await page.keyboard.press('ArrowUp');
  await expect(menu.getByRole('menuitem', { name: 'Try again', exact: true })).toBeFocused();
  await page.keyboard.press('ArrowUp');
  await expect(copy).toBeFocused();
  await page.evaluate(() => window.fixture.liveCopy.setAttribute('aria-label', 'Copy completed response'));
  const renamed = menu.getByRole('menuitem', { name: 'Copy completed response', exact: true });
  await expect(renamed).toBeFocused();
  await expect(renamed).toHaveText('Copy completed response');
  expect(await renamed.evaluate(item => item === window.fixture.liveMenuItem)).toBe(true);
  await page.keyboard.press('Enter');
  await expect(menu).toHaveCount(0);
  expect(await page.evaluate(() => window.fixture.copies)).toBe(1);
  await expect(trigger).toBeFocused();
  await preferences(page, { nativeControls: true });
  await trigger.press('Enter');
  await expect(menu.getByRole('menuitem', { name: 'Copy completed response', exact: true })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(menu).toHaveCount(0);
  await expect(trigger).toBeFocused();
  expect(await page.evaluate(() => window.fixture.copies)).toBe(2);
});

test('open conversation menus follow text and accessible native labels in place', async ({ page }) => {
  await loadFixture(page, 'classic-chat', { beforeTheme: async page => page.evaluate(() => {
    window.fixture.modelClicks = 0;
    document.getElementById('model-picker').addEventListener('click', () => { window.fixture.modelClicks += 1; });
    const label = document.createElement('span'); label.id = 'native-model-label'; label.hidden = true;
    label.textContent = 'Model details'; document.getElementById('page-header').append(label);
  }) });
  await page.locator('.cv-chat-header .cv-menu-toggle').click();
  const menu = page.locator('.cv-chat-header [role="menu"]');
  await menu.getByRole('menuitem', { name: 'ChatGPT model', exact: true }).evaluate(item => { window.fixture.modelMenuItem = item; });
  await page.evaluate(() => { document.getElementById('model-picker').firstChild.nodeValue = 'Current model'; });
  const renamed = menu.getByRole('menuitem', { name: 'Current model', exact: true });
  await expect(renamed).toBeFocused();
  await expect(renamed).toHaveText('Current model');
  await page.evaluate(() => document.getElementById('model-picker').setAttribute('aria-labelledby', 'native-model-label'));
  const labelled = menu.getByRole('menuitem', { name: 'Model details', exact: true });
  await expect(labelled).toBeFocused();
  expect(await labelled.evaluate(item => item === window.fixture.modelMenuItem)).toBe(true);
  await page.evaluate(() => { document.getElementById('native-model-label').firstChild.nodeValue = 'Updated model details'; });
  const updated = menu.getByRole('menuitem', { name: 'Updated model details', exact: true });
  await expect(updated).toBeFocused();
  expect(await updated.evaluate(item => item === window.fixture.modelMenuItem)).toBe(true);
  await updated.click();
  expect(await page.evaluate(() => window.fixture.modelClicks)).toBe(1);
});

test('v0.7: an already open message menu invokes the replacement native action instead of its detached predecessor', async ({ page }) => {
  await loadFixture(page,'work-thread',{beforeTheme:async page=>page.evaluate(()=>{
    const button=document.querySelector('.turn-action-controls [aria-label="Copiar resposta"]');
    window.fixture.actionReplacement={old:button,oldCalls:0,newCalls:0};
    button.addEventListener('click',()=>window.fixture.actionReplacement.oldCalls++);
  })});
  const trigger=page.locator('[data-chatgpt-assistant-response]').first().locator(':scope > .cv-message-menu-button');
  // Focus and activation in one task deliberately leave a native scroll event
  // queued until after opening. The anchor already has its final position.
  const opening=await trigger.evaluate(button=>new Promise(resolve=>{
    const scroller=button.closest('[data-cv-thread-scroll]');
    let openingBounds;
    const inspect=()=>({open:!!document.querySelector('body > .cv-message-menu'),bounds:button.getBoundingClientRect().toJSON(),openingBounds});
    let timer;
    const onScroll=event=>{
      if(event.target!==scroller)return;
      document.removeEventListener('scroll',onScroll,true);clearTimeout(timer);
      requestAnimationFrame(()=>resolve({observed:true,trusted:event.isTrusted,...inspect()}));
    };
    document.addEventListener('scroll',onScroll,true);
    timer=setTimeout(()=>{document.removeEventListener('scroll',onScroll,true);resolve({observed:false,...inspect()});},1500);
    scroller.scrollTop=scroller.scrollTop>0?0:Math.min(80,scroller.scrollHeight-scroller.clientHeight);
    button.focus();button.click();openingBounds=button.getBoundingClientRect().toJSON();
  }));
  expect(opening.observed).toBe(true);expect(opening.trusted).toBe(true);
  expect(opening.bounds).toEqual(opening.openingBounds);
  expect(opening.open,'A delayed focus scroll at the opening position must not close the menu').toBe(true);
  const item=page.locator('body > .cv-message-menu').getByRole('menuitem',{name:'Copiar resposta',exact:true});
  await expect(item).toBeVisible();
  await page.evaluate(()=>{
    const replacement=document.createElement('button');replacement.type='button';replacement.setAttribute('aria-label','Copiar resposta');replacement.textContent='Copiar';
    replacement.addEventListener('click',()=>window.fixture.actionReplacement.newCalls++);
    window.fixture.actionReplacement.old.replaceWith(replacement);window.fixture.actionReplacement.current=replacement;
  });
  await item.click();
  expect(await page.evaluate(()=>({old:window.fixture.actionReplacement.oldCalls,current:window.fixture.actionReplacement.newCalls,oldConnected:window.fixture.actionReplacement.old.isConnected}))).toEqual({old:0,current:1,oldConnected:false});
  await expect(page.locator('body > .cv-message-menu')).toHaveCount(0);
  await expect(page.locator('[data-cv-action-host],[data-cv-action-anchor]')).toHaveCount(0);
  expect(await page.evaluate(()=>window.fixture.actionReplacement.current.isConnected)).toBe(true);

  await trigger.focus();await trigger.press('Enter');
  await expect(item).toBeVisible();
  const displacement=await trigger.evaluate(button=>{
    const scroller=button.closest('[data-cv-thread-scroll]'),before=button.getBoundingClientRect().top;
    const max=scroller.scrollHeight-scroller.clientHeight;
    scroller.scrollTop+=scroller.scrollTop+32<=max?32:-32;
    return Math.abs(button.getBoundingClientRect().top-before);
  });
  expect(displacement).toBeGreaterThan(.5);
  await expect(page.locator('body > .cv-message-menu')).toHaveCount(0);
  expect(await page.evaluate(()=>window.fixture.actionReplacement.newCalls)).toBe(1);
});

test('v0.7: message chevrons keep user and assistant native actions separate and preserve nested native popups', async ({ page }) => {
  await loadFixture(page, 'work-thread', {beforeTheme: async page => page.evaluate(() => {
    const user = document.querySelector('[data-user-message-bubble]');
    user.textContent='Short question';
    const turn = user.closest('[data-virtualized-turn]');
    const assistant = turn.querySelector('[data-chatgpt-assistant-response]');
    const userActions = document.createElement('div'); userActions.setAttribute('data-message-actions',''); userActions.id='native-user-actions';
    const userCopy = document.createElement('button'); userCopy.type='button'; userCopy.setAttribute('aria-label','Copy user question'); userCopy.textContent='Copy question'; userActions.append(userCopy); user.after(userActions);
    const assistantActions = turn.querySelector('.turn-action-controls'); assistantActions.id='native-assistant-actions';
    const assistantCopy = assistantActions.querySelector('[aria-label="Copiar resposta"]');
    const options = document.createElement('button'); options.type='button'; options.setAttribute('aria-label','Native response options'); options.textContent='Options'; assistantActions.append(options);
    const disabled = document.createElement('button'); disabled.type='button'; disabled.disabled=true; disabled.setAttribute('aria-label','Unavailable response action'); assistantActions.append(disabled);
    window.fixture.messageActions={user,assistant,userCopy,assistantCopy,userActions,assistantActions,userCopies:0,assistantCopies:0,optionsCalls:0,nativeChoices:0};
    userCopy.addEventListener('click',()=>window.fixture.messageActions.userCopies++);
    assistantCopy.addEventListener('click',()=>window.fixture.messageActions.assistantCopies++);
    options.addEventListener('click',()=>{
      window.fixture.messageActions.optionsCalls++;
      options.setAttribute('aria-expanded','true');
      const popup=document.createElement('div'); popup.id='native-message-popup'; popup.setAttribute('role','menu');
      popup.style.cssText='position:fixed;left:600px;top:160px;z-index:5000;box-sizing:border-box;width:180px;height:100px;padding:14px;background:rgb(39,44,61);color:white;opacity:1';
      const choice=document.createElement('button'); choice.type='button'; choice.textContent='Native response detail'; choice.setAttribute('role','menuitem');
      choice.addEventListener('click',()=>{window.fixture.messageActions.nativeChoices++;options.setAttribute('aria-expanded','false');popup.remove();});
      popup.append(choice);assistantActions.append(popup);choice.focus();
    });
  })});
  const user=page.locator('[data-user-message-bubble]').first();
  const assistant=page.locator('[data-chatgpt-assistant-response]').first();
  const userTrigger=user.locator(':scope > .cv-message-menu-button');
  const assistantTrigger=assistant.locator(':scope > .cv-message-menu-button');
  await expect(userTrigger).toHaveCount(1);
  await expect(assistantTrigger).toHaveCount(1);
  const messageTime=user.locator('.cv-message-time');
  await expect(messageTime).toBeVisible();
  await expect(page.locator('#native-user-actions')).toBeHidden();
  await expect(page.locator('#native-assistant-actions')).toBeHidden();
  await user.hover();
  const maskBefore=await user.evaluate(node=>{
    const time=node.querySelector('.cv-message-time'),trigger=node.querySelector('.cv-message-menu-button');
    return {background:getComputedStyle(node).backgroundColor,time:time.getBoundingClientRect().toJSON(),trigger:trigger.getBoundingClientRect().toJSON(),text:node.firstChild.nodeValue};
  });
  await userTrigger.click();
  let menu=page.locator('body > .cv-message-menu');
  await expect(menu.getByRole('menuitem')).toHaveCount(1);
  // Metadata and the trigger can geometrically overlap: the intended hover
  // mask must remain opaque after the native 120ms button transition ends.
  await page.waitForTimeout(180);
  await expect(userTrigger).toHaveCSS('background-color',maskBefore.background);
  await expect(userTrigger).toHaveCSS('z-index','5');
  const maskAfter=await user.evaluate(node=>({time:node.querySelector('.cv-message-time').getBoundingClientRect().toJSON(),trigger:node.querySelector('.cv-message-menu-button').getBoundingClientRect().toJSON(),text:node.firstChild.nodeValue}));
  expect(maskAfter).toEqual({time:maskBefore.time,trigger:maskBefore.trigger,text:maskBefore.text});
  await expect(menu.getByRole('menuitem',{name:'Copy user question',exact:true})).toBeFocused();
  await menu.getByRole('menuitem',{name:'Copy user question',exact:true}).click();
  expect(await page.evaluate(()=>window.fixture.messageActions.userCopies)).toBe(1);
  expect(await page.evaluate(()=>window.fixture.messageActions.assistantCopies)).toBe(0);
  await expect(menu).toHaveCount(0);
  await expect(page.locator('[data-cv-action-host],[data-cv-action-anchor]')).toHaveCount(0);
  await expect(userTrigger).toBeFocused();
  await expect(messageTime).toBeVisible();

  await assistantTrigger.focus(); await assistantTrigger.press('Enter');
  menu=page.locator('body > .cv-message-menu');
  await expect(menu.getByRole('menuitem',{name:'Copy user question',exact:true})).toHaveCount(0);
  await expect(menu.getByRole('menuitem',{name:'Unavailable response action',exact:true})).toBeDisabled();
  await menu.getByRole('menuitem',{name:'Copiar resposta',exact:true}).click();
  expect(await page.evaluate(()=>window.fixture.messageActions.assistantCopies)).toBe(1);
  expect(await page.evaluate(()=>window.fixture.messageActions.userCopies)).toBe(1);
  await assistantTrigger.focus(); await assistantTrigger.press('Enter');
  await page.locator('body > .cv-message-menu').getByRole('menuitem',{name:'Native response options',exact:true}).click();
  expect(await page.evaluate(()=>window.fixture.messageActions.optionsCalls), 'Moving focus from the first menu item must not remove a later item before its click').toBe(1);
  const nativePopup=page.locator('#native-message-popup');
  await expect(nativePopup).toBeVisible();
  await expect(nativePopup).toHaveCSS('background-color','rgb(39, 44, 61)');
  await expect(nativePopup).toHaveCSS('padding','14px');
  expect(await nativePopup.evaluate(node=>{const r=node.getBoundingClientRect();return [r.width,r.height];})).toEqual([180,100]);
  await expect(page.locator('#native-assistant-actions')).toHaveCSS('opacity','1');
  await nativePopup.getByRole('menuitem',{name:'Native response detail',exact:true}).click();
  expect(await page.evaluate(()=>window.fixture.messageActions.nativeChoices)).toBe(1);
  await expect(nativePopup).toHaveCount(0);
  await expect(page.locator('[data-cv-action-host],[data-cv-action-anchor]')).toHaveCount(0);
  await expect(assistantTrigger).toBeFocused();

  // A control with no usable label must remain reachable in its native bar.
  await page.evaluate(()=>{
    const button=document.createElement('button');button.type='button';button.id='native-unlabelled-action';
    button.style.cssText='width:30px;height:30px';
    window.fixture.messageActions.unlabelledClicks=0;
    button.addEventListener('click',()=>window.fixture.messageActions.unlabelledClicks++);
    window.fixture.messageActions.assistantActions.append(button);
  });
  await expect(page.locator('#native-assistant-actions')).not.toHaveAttribute('data-cv-actions-collapsed','true');
  await assistant.hover();
  await page.locator('#native-unlabelled-action').click();
  expect(await page.evaluate(()=>window.fixture.messageActions.unlabelledClicks)).toBe(1);
  await preferences(page,{enabled:false});
  await expect(page.locator('.cv-message-menu-button,.cv-message-menu')).toHaveCount(0);
  expect(await page.evaluate(()=>{
    const a=window.fixture.messageActions;
    return a.userCopy===document.querySelector('#native-user-actions button')&&a.assistantCopy===document.querySelector('#native-assistant-actions [aria-label="Copiar resposta"]');
  })).toBe(true);
});

test('v0.7: replacing an editor inside the same native form reconnects emoji insertion and undo to the new editor', async ({ page }) => {
  await loadFixture(page,'work-home');
  await page.locator('[data-cv-editor]').fill('Detached draft must not be changed.');
  await page.locator('.cv-emoji-button').click();
  await page.evaluate(()=>{
    const old=window.fixture.editor;
    const replacement=document.createElement('div');replacement.className=old.className;
    replacement.setAttribute('data-composer-markdown','');replacement.contentEditable='true';replacement.setAttribute('role','textbox');replacement.setAttribute('aria-label','Remounted message');
    replacement.textContent='Hello world';
    window.fixture.remount={old,form:window.fixture.form,oldTrigger:document.querySelector('.cv-emoji-button'),oldPanel:document.querySelector('.cv-emoji-popover'),inputEvents:0};
    replacement.addEventListener('input',()=>window.fixture.remount.inputEvents++);
    old.replaceWith(replacement);window.fixture.editor=replacement;
  });
  const editor=page.locator('[data-cv-editor]');
  await expect(editor).toHaveText('Hello world');
  await expect(page.locator('.cv-emoji-button')).toHaveCount(1);
  await expect(page.locator('.cv-emoji-popover')).toHaveCount(1);
  expect(await page.evaluate(()=>!window.fixture.remount.oldTrigger.isConnected&&!window.fixture.remount.oldPanel.isConnected&&window.fixture.remount.form===window.fixture.form)).toBe(true);
  await editor.focus();
  await page.evaluate(()=>{
    const text=document.createTreeWalker(window.fixture.editor,NodeFilter.SHOW_TEXT).nextNode();
    const range=document.createRange();range.setStart(text,6);range.collapse(true);
    const selection=getSelection();selection.removeAllRanges();selection.addRange(range);
  });
  await page.locator('.cv-emoji-button').click();
  await page.locator('[data-cv-emoji="🙂"]').click();
  await expect(editor).toHaveText('Hello 🙂world');
  expect(await page.evaluate(()=>window.fixture.remount.old.textContent)).toBe('Detached draft must not be changed.');
  expect(await page.evaluate(()=>window.fixture.remount.inputEvents)).toBeGreaterThan(0);
  expect(await page.evaluate(()=>window.fixture.sends)).toBe(0);
  await editor.press('Control+z');
  await expect(editor).toHaveText('Hello world');
  await page.locator('[data-cv-composer] button[type="submit"]').click();
  expect(await page.evaluate(()=>window.fixture.sends)).toBe(1);
  expect(await page.evaluate(()=>window.fixture.lastMessage)).toBe('Hello world');
  await preferences(page,{enabled:false});
  await expect(page.locator('[data-composer-markdown]')).toHaveAttribute('aria-label','Remounted message');
  await expect(page.locator('[data-cv-editor],.cv-emoji-button')).toHaveCount(0);
  expect(await page.evaluate(()=>window.fixture.editor.isConnected&&window.fixture.form===window.fixture.remount.form)).toBe(true);
});

test('v0.7: send ink stays unclipped, green accents and a single header divider preserve native inline popups', async ({ page }) => {
  await loadFixture(page,'work-thread',{settings:{colorScheme:'dark'},beforeTheme:async page=>page.evaluate(()=>{
    const popup=document.createElement('div');popup.id='native-inline-composer-popup';popup.setAttribute('role','menu');
    popup.style.cssText='position:fixed;right:220px;top:180px;z-index:3000;box-sizing:border-box;width:184px;height:116px;padding:18px;background:rgb(48,50,65);color:rgb(242,243,244);border:3px solid rgb(70,72,88);border-radius:9px';
    const choice=document.createElement('button');choice.type='button';choice.setAttribute('role','menuitem');choice.textContent='Native popup choice';choice.style.cssText='box-sizing:border-box;width:120px;height:42px;padding:6px;background:rgb(70,72,88);color:rgb(242,243,244);font:400 13px/20px Arial;border:2px solid rgb(96,98,114);border-radius:5px';
    const popupAccent=document.createElement('span');popupAccent.id='native-popup-accent';popupAccent.setAttribute('data-tone','accent');popupAccent.style.color='rgb(147,51,234)';popupAccent.textContent='Native accent';
    popup.append(choice,popupAccent);document.querySelector('[data-composer-trailing-controls]').append(popup);
    const accent=document.createElement('span');accent.id='native-message-accent';accent.setAttribute('data-tone','accent');accent.style.color='rgb(147,51,234)';accent.textContent='Native response highlight';document.querySelector('[data-chatgpt-assistant-response] p').append(accent);
    const inspect=node=>{const s=getComputedStyle(node),r=node.getBoundingClientRect();return {background:s.backgroundColor,color:s.color,padding:s.padding,border:s.border,width:r.width,height:r.height,font:s.font};};
    window.fixture.popupSnapshot={surface:inspect(popup),button:inspect(choice)};window.fixture.popupClicks=0;
    choice.addEventListener('click',()=>window.fixture.popupClicks++);
  })});
  const styles=await page.evaluate(()=>{
    const inspect=node=>{const s=getComputedStyle(node),r=node.getBoundingClientRect();return {background:s.backgroundColor,color:s.color,padding:s.padding,border:s.border,width:r.width,height:r.height,font:s.font};};
    return {before:window.fixture.popupSnapshot,after:{surface:inspect(document.getElementById('native-inline-composer-popup')),button:inspect(document.querySelector('#native-inline-composer-popup button'))}};
  });
  expect(styles.after).toEqual(styles.before);
  await expect(page.locator('#native-popup-accent')).toHaveCSS('color','rgb(147, 51, 234)');
  await expect(page.locator('#native-message-accent')).toHaveCSS('color','rgb(33, 192, 99)');
  await page.getByRole('menuitem',{name:'Native popup choice',exact:true}).click();
  expect(await page.evaluate(()=>window.fixture.popupClicks)).toBe(1);
  await expect(page.locator('.cv-chat-header > .cv-header-actions')).toHaveCSS('gap','16px');
  await expect(page.locator('[data-cv-main]')).toHaveCSS('border-inline-start-width','0px');
  await expect(page.locator('[data-cv-sidebar-panel]')).toHaveCSS('border-inline-end-width','1px');
  await expect(page.locator('[data-cv-sidebar-panel]')).toHaveCSS('border-inline-end-color','rgba(255, 255, 255, 0.1)');
  const assertSendGeometry=async()=>{
    const geometry=await page.locator('[data-cv-composer] button[type="submit"]').evaluate(button=>{
      const svg=[...button.querySelectorAll('svg')].find(node=>node.getClientRects().length);
      const b=button.getBoundingClientRect(),s=svg.getBoundingClientRect(),ink=svg.getBBox(),view=svg.viewBox.baseVal;
      const clipped=[];
      for(let p=button;p&&p!==document.documentElement;p=p.parentElement){
        if(!p.getClientRects().length)continue;
        const style=getComputedStyle(p),r=p.getBoundingClientRect();
        if((/(hidden|clip|auto|scroll)/.test(style.overflowX)&&(s.left<r.left-1||s.right>r.right+1))||(/(hidden|clip|auto|scroll)/.test(style.overflowY)&&(s.top<r.top-1||s.bottom>r.bottom+1)))clipped.push(p.tagName);
      }
      return {button:[b.width,b.height],svg:[s.width,s.height],inside:b.left<=s.left&&b.right>=s.right&&b.top<=s.top&&b.bottom>=s.bottom,inkInside:ink.x>=view.x-.1&&ink.y>=view.y-.1&&ink.x+ink.width<=view.x+view.width+.1&&ink.y+ink.height<=view.y+view.height+.1,clipped};
    });
    expect(geometry.button).toEqual([40,40]);expect(geometry.svg).toEqual([24,24]);
    expect(geometry.inside).toBe(true);expect(geometry.inkInside).toBe(true);expect(geometry.clipped).toEqual([]);
  };
  await assertSendGeometry();
  await page.locator('[data-cv-editor]').fill('First line\nSecond line\nThird line\nFourth line');
  await assertSendGeometry();
  await preferences(page,{colorScheme:'light'});
  await expect(page.locator('#native-message-accent')).toHaveCSS('color','rgb(27, 135, 85)');
  await expect(page.locator('#native-popup-accent')).toHaveCSS('color','rgb(147, 51, 234)');
  await expect(page.locator('[data-cv-sidebar-panel]')).toHaveCSS('border-inline-end-color','rgba(0, 0, 0, 0.1)');
  await page.setViewportSize({width:390,height:844});
  await expect(page.locator('.cv-chat-header > .cv-header-actions')).toHaveCSS('gap','8px');
  await assertSendGeometry();
  await expectNoHorizontalPageOverflow(page);
});

test('v0.7: the native scroll-to-latest button stays in the corner and keeps its visibility and click handler', async ({ page }) => {
  await loadFixture(page, 'work-thread', {beforeTheme: async page => page.evaluate(() => {
    const button=document.querySelector('[aria-label="Ir para a última mensagem"]');
    window.fixture.scrollButton=button;window.fixture.scrollClicks=0;
    button.addEventListener('click',()=>window.fixture.scrollClicks++);
  })});
  const button=page.locator('[data-cv-scroll-bottom]');
  await expect(button).toHaveCount(1);
  await expect(button).toHaveCSS('width','40px');
  await expect(button).toHaveCSS('height','40px');
  await expect(button).toHaveCSS('bottom','24px');
  await expect(button).toHaveCSS('transform','none');
  const inset=await button.evaluate(node=>document.querySelector('[data-cv-main]').getBoundingClientRect().right-node.getBoundingClientRect().right);
  expect(inset).toBeGreaterThanOrEqual(20);expect(inset).toBeLessThanOrEqual(40);
  await button.click();
  expect(await page.evaluate(()=>window.fixture.scrollClicks)).toBe(1);
  await button.evaluate(node=>node.style.opacity='0');
  await expect(button).toHaveCSS('opacity','0');
  await button.evaluate(node=>node.style.opacity='1');
  await page.setViewportSize({width:390,height:844});
  await expect(button).toHaveCSS('right','16px');
  await button.click();
  expect(await page.evaluate(()=>window.fixture.scrollClicks)).toBe(2);
  await preferences(page,{enabled:false});
  await expect(page.locator('[data-cv-scroll-bottom]')).toHaveCount(0);
  expect(await page.evaluate(()=>window.fixture.scrollButton===document.querySelector('[aria-label="Ir para a última mensagem"]')&&window.fixture.scrollButton.textContent==='↓')).toBe(true);
  await expect(page.locator('[aria-label="Ir para a última mensagem"]')).toHaveCSS('width','34px');
});

test('v0.6: project avatars have two overlapping layers and keep the original project click handler', async ({ page }) => {
  await loadFixture(page, 'work-thread', { beforeTheme: async page => page.evaluate(() => {
    const project = document.querySelector('[data-app-action-sidebar-project-row]');
    window.fixture.project = project; window.fixture.projectClicks = 0;
    project.addEventListener('click', event => { if (!event.target.closest('button')) window.fixture.projectClicks += 1; });
  }) });
  const project = page.locator('[data-app-action-sidebar-project-row]');
  const avatar = project.locator(':scope > .cv-row-avatar.cv-project-avatar');
  await expect(avatar).toBeVisible();
  await expect(avatar.locator(':scope > .cv-photo')).toHaveCount(1);
  await expect(avatar.locator(':scope > .cv-project-badge [data-cv-icon="group"]')).toBeVisible();
  const geometry = await avatar.evaluate(node => {
    const photo = node.querySelector('.cv-photo').getBoundingClientRect();
    const badge = node.querySelector('.cv-project-badge').getBoundingClientRect();
    return {offsetX:badge.x-photo.x,offsetY:badge.y-photo.y,overlapX:Math.min(photo.right,badge.right)-Math.max(photo.left,badge.left),overlapY:Math.min(photo.bottom,badge.bottom)-Math.max(photo.top,badge.top)};
  });
  expect(geometry.offsetX).toBeGreaterThan(0); expect(geometry.offsetY).toBeGreaterThan(0);
  expect(geometry.overlapX).toBeGreaterThan(0); expect(geometry.overlapY).toBeGreaterThan(0);
  await project.locator('[data-marquee-content]').click();
  expect(await page.evaluate(() => window.fixture.projectClicks)).toBe(1);
  await preferences(page, { enabled: false });
  await expect(project.locator('.cv-row-avatar, .cv-project-badge')).toHaveCount(0);
  expect(await page.evaluate(() => window.fixture.project === document.querySelector('[data-app-action-sidebar-project-row]'))).toBe(true);
  await project.locator('[data-marquee-content]').click();
  expect(await page.evaluate(() => window.fixture.projectClicks)).toBe(2);
});

test('v0.6: menu proxies preserve native icon geometry and project actions without a generic chat fallback', async ({ page }) => {
  await loadFixture(page, 'classic-chat', { beforeTheme: async page => page.evaluate(() => {
    const sidebar = document.querySelector('.native-sidebar-actions');
    const svgNS = 'http://www.w3.org/2000/svg';
    const add = (label, attributes = {}) => {
      const button = document.createElement('button'); button.type = 'button'; button.setAttribute('aria-label', label);
      for (const [key,value] of Object.entries(attributes)) button.setAttribute(key,value);
      sidebar.append(button); return button;
    };
    const create = add('Create workspace', {'data-app-action-sidebar-project-create':''});
    const svg = document.createElementNS(svgNS, 'svg'); svg.setAttribute('viewBox', '0 0 32 32'); svg.setAttribute('class', 'native-project-vector');
    const path = document.createElementNS(svgNS, 'path'); path.setAttribute('d', 'M4 7h10l3 4h11v15H4Z'); path.setAttribute('fill-rule', 'evenodd');
    svg.append(path); create.append(svg);
    const projectOptions = add('Opções da barra lateral do projeto');
    const dots = document.createElementNS(svgNS, 'svg'); dots.setAttribute('viewBox', '0 0 24 24');
    for (const cy of [5,12,19]) { const dot = document.createElementNS(svgNS, 'circle'); dot.setAttribute('cx','12'); dot.setAttribute('cy',String(cy)); dot.setAttribute('r','1'); dots.append(dot); }
    projectOptions.append(dots);
    const fallbackProject = add('New project');
    add('Chat sidebar options');
    const unknown = document.createElement('button'); unknown.type = 'button'; unknown.setAttribute('aria-label','Custom native action'); document.getElementById('page-header').append(unknown);
    window.fixture.projectActions = {create,projectOptions,fallbackProject,created:0,options:0};
    create.addEventListener('click', () => { window.fixture.projectActions.created += 1; });
    projectOptions.addEventListener('click', () => {
      window.fixture.projectActions.options += 1; projectOptions.setAttribute('aria-expanded','true');
      const menu = document.createElement('div'); menu.id='native-project-popup'; menu.setAttribute('role','menu'); menu.style.cssText='position:fixed;right:20px;top:150px;z-index:5000;background:rgb(17,45,99);padding:12px';
      const close = document.createElement('button'); close.type='button'; close.textContent='Native project choice'; close.setAttribute('role','menuitem');
      close.addEventListener('click',()=>{ projectOptions.setAttribute('aria-expanded','false'); menu.remove(); });
      menu.append(close); document.body.append(menu); close.focus();
    });
  }) });
  const app = page.locator('.cv-sidebar-tools');
  await app.locator('.cv-menu-toggle').click();
  const nativeCreate = app.getByRole('menuitem', {name:'Create workspace',exact:true});
  const copied = nativeCreate.locator('svg[data-cv-native-action-icon]');
  await expect(copied).toBeVisible();
  await expect(copied).toHaveAttribute('viewBox','0 0 32 32');
  await expect(copied.locator('path')).toHaveAttribute('d','M4 7h10l3 4h11v15H4Z');
  await expect(copied.locator('path')).toHaveAttribute('fill-rule','evenodd');
  await expect(copied).not.toHaveAttribute('class',/.*/);
  const options = app.getByRole('menuitem',{name:'Opções da barra lateral do projeto',exact:true});
  await expect(options.locator('svg[data-cv-native-action-icon] circle')).toHaveCount(3);
  const fallbackProject = app.getByRole('menuitem',{name:'New project',exact:true});
  await expect(fallbackProject.locator('svg')).toBeVisible();
  await expect(fallbackProject.locator('[data-cv-icon="chat"]')).toHaveCount(0);
  await expect(fallbackProject.locator('path')).toHaveAttribute('d',/M12 12v5/);
  await expect(app.getByRole('menuitem',{name:'Chat sidebar options',exact:true}).locator('[data-cv-icon="more"]')).toBeVisible();
  await nativeCreate.click();
  expect(await page.evaluate(()=>window.fixture.projectActions.created)).toBe(1);
  await app.locator('.cv-menu-toggle').click();
  await options.click();
  await expect(page.locator('#native-project-popup')).toBeVisible();
  await expect(page.locator('#native-project-popup')).toHaveCSS('background-color','rgb(17, 45, 99)');
  expect(await page.evaluate(()=>window.fixture.projectActions.options)).toBe(1);
  await page.getByRole('menuitem',{name:'Native project choice',exact:true}).click();
  await expect(page.locator('#native-project-popup')).toHaveCount(0);
  await page.locator('.cv-chat-header .cv-menu-toggle').click();
  const chat = page.locator('.cv-chat-header [role="menu"]');
  await expect(chat.getByRole('menuitem',{name:'Share chat',exact:true}).locator('path')).toHaveAttribute('d',/M12 16V3/);
  await expect(chat.getByRole('menuitem',{name:'Custom native action',exact:true}).locator('svg')).toHaveCount(0);
  await expect(chat.locator('.cv-native-action [data-cv-icon="chat"]')).toHaveCount(0);
  await preferences(page,{enabled:false});
  expect(await page.evaluate(()=>window.fixture.projectActions.create === document.querySelector('[data-app-action-sidebar-project-create]'))).toBe(true);
  await expect(page.locator('.native-project-vector > path')).toHaveAttribute('d','M4 7h10l3 4h11v15H4Z');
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
  const search = page.getByRole('searchbox', { name: 'Search or start a new chat' });
  const conversation = page.locator('a[href="/c/weekend"]');
  await search.fill('Weekend');
  await expect(conversation).toBeVisible();
  await expect(page.locator('a[href="/c/algorithms"]')).toBeHidden();
  expect(await conversation.evaluate(node => node.firstChild.nodeType === Node.TEXT_NODE)).toBe(true);

  // Updating Text.nodeValue emits characterData, with no added/removed nodes.
  await conversation.evaluate(node => { node.firstChild.nodeValue = 'Renamed conversation'; });
  await expect.poll(() => conversation.evaluate(node => node.firstChild.nodeValue)).toBe('Renamed conversation');
  await expect(conversation).toBeHidden();

  // Replacing textContent emits a childList containing text nodes only.
  await conversation.evaluate(node => { node.textContent = 'Weekend review'; });
  await expect.poll(() => conversation.evaluate(node => node.firstChild.nodeValue)).toBe('Weekend review');
  await expect(conversation).toBeVisible();
  await conversation.evaluate(node => { node.textContent = 'Renamed again'; });
  await expect(conversation).toBeHidden();
  await search.fill('');
  await expect(conversation).toBeVisible();
  await expect.poll(() => conversation.evaluate(node => node.firstChild.nodeValue)).toBe('Renamed again');
  await expect(page.locator('a[href="/c/algorithms"]')).toBeVisible();
});

test('current Work thread decorates visible bodies without turning screen-reader role headings into bubbles', async ({ page }) => {
  await loadFixture(page, 'work-thread');
  await expect(page.locator('[data-message-author-role]')).toHaveCount(0);
  await expect(page.locator('[data-cv-message="user"]')).toHaveCount(2);
  await expect(page.locator('[data-cv-message="assistant"]')).toHaveCount(2);
  await expect(page.locator('[data-conversation-role][data-cv-message]')).toHaveCount(0);
  await expect(page.locator('[data-virtualized-turn][data-cv-turn]')).toHaveCount(0);
  const assistants = page.locator('[data-chatgpt-assistant-response]');
  await expect(assistants.nth(0).locator('[data-response-body]')).toHaveCount(1);
  await expect(assistants.nth(1).locator('[data-response-body]')).toHaveCount(0);

  const rendering = await page.evaluate(() => {
    const native = window.__nativeNodes.map(entry => entry.node);
    const bodies = [...document.querySelectorAll('[data-user-message-bubble], [data-chatgpt-assistant-response]')];
    return {
      identical: bodies.every(node => native.includes(node) && node.isConnected),
      bubbles: bodies.map(node => {
        const style = getComputedStyle(node), box = node.getBoundingClientRect();
        return { background: style.backgroundColor, radius: parseFloat(style.borderBottomLeftRadius), width: box.width, height: box.height };
      }),
      headings: [...document.querySelectorAll('h4[data-conversation-role]')].map(node => {
        const box = node.getBoundingClientRect();
        return { width: box.width, height: box.height };
      }),
    };
  });
  expect(rendering.identical, 'Theme must retain both real Work message containers').toBe(true);
  for (const bubble of rendering.bubbles) {
    expect(bubble.background).not.toBe('rgba(0, 0, 0, 0)');
    expect(bubble.radius).toBeGreaterThan(0);
    expect(bubble.width).toBeGreaterThan(40);
    expect(bubble.height).toBeGreaterThan(20);
  }
  expect(rendering.bubbles[0].background).not.toBe(rendering.bubbles[1].background);
  for (const heading of rendering.headings) {
    expect(heading.width).toBeLessThanOrEqual(1);
    expect(heading.height).toBeLessThanOrEqual(1);
  }
  const preview = await page.locator('a[href="/c/fixture-alpha"]').getAttribute('data-cv-preview');
  expect(preview).toContain('Sim. Primeiro confirme');
  expect(preview).not.toContain('O ChatGPT disse');
  await expectNoHorizontalPageOverflow(page);
});

test('current Work virtualized turns grow with streamed content while retaining the native history prefix', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await loadFixture(page, 'work-thread');
  const geometry = () => page.evaluate(() => {
    const rect = node => {
      const box = node.getBoundingClientRect();
      return { top: box.top, bottom: box.bottom, height: box.height };
    };
    return {
      prefix: getComputedStyle(document.querySelector('.current-virtual-window')).marginTop,
      totalStyle: document.querySelector('.current-virtual-space').getAttribute('style'),
      turns: [...document.querySelectorAll('[data-virtualized-turn]')].map(turn => ({
        ...rect(turn),
        user: rect(turn.querySelector('[data-user-message-bubble]')),
        assistant: rect(turn.querySelector('[data-chatgpt-assistant-response]')),
      })),
    };
  });
  const before = await geometry();
  await page.evaluate(() => {
    const paragraph = document.querySelector('[data-chatgpt-assistant-response] p');
    window.fixture.workStream = { paragraph, text: paragraph.firstChild, clicks: 0 };
    paragraph.addEventListener('click', () => { window.fixture.workStream.clicks += 1; });
    window.fixture.workStream.text.appendData(' Cada etapa pode ser revisada com um exemplo pequeno e verificável.'.repeat(12));
  });
  await expect.poll(async () => (await geometry()).turns[0].height - before.turns[0].height).toBeGreaterThan(60);
  const after = await geometry();
  expect(after.prefix, 'The prefix represents unmounted older messages').toBe('180px');
  expect(after.totalStyle, 'Only mounted turns may be resized by the theme').toBe(before.totalStyle);
  for (const turn of after.turns) {
    expect(turn.user.top).toBeGreaterThanOrEqual(turn.top - 1);
    expect(turn.assistant.top).toBeGreaterThanOrEqual(turn.user.bottom);
    expect(turn.assistant.bottom).toBeLessThanOrEqual(turn.bottom + 1);
  }
  expect(after.turns[1].top).toBeGreaterThanOrEqual(after.turns[0].bottom);
  expect(await page.evaluate(() => window.fixture.workStream.paragraph.firstChild === window.fixture.workStream.text)).toBe(true);
  // The original listener also survives, independent of scroll visibility.
  await page.evaluate(() => window.fixture.workStream.paragraph.click());
  expect(await page.evaluate(() => window.fixture.workStream.clicks)).toBe(1);
  await expectNoHorizontalPageOverflow(page);
});

test('current Work sidebar expands every fixed wrapper and keeps history plus real project controls searchable', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await loadFixture(page, 'work-thread');
  const aside = await page.locator('aside').boundingBox();
  const widths = await page.locator('[data-cv-sidebar-shell]').evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().width));
  expect(widths).toHaveLength(2);
  for (const width of widths) {
    expect(width, 'A nested native 340px width must not clip the expanded sidebar').toBeGreaterThan(400);
    expect(Math.abs(width - aside.width)).toBeLessThanOrEqual(2);
  }
  await expect(page.locator('[data-sidebar-wordmark]')).toBeHidden();
  await expect(page.locator('[data-slate-sidebar-content]')).toBeVisible();
  await expect(page.locator('a[href="/c/fixture-alpha"]')).toBeVisible();
  await expect(page.locator('[data-app-action-sidebar-scroll]')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Configurações da conta', exact: true })).toBeVisible();
  const project = page.locator('[data-app-action-sidebar-project-row]');
  await expect(project).toHaveAttribute('role', 'button');
  await expect(project.locator('[data-marquee-text]')).toHaveAttribute('data-cv-chat-link', '');
  await expect(project).toHaveAttribute('data-cv-initial', 'P');
  await expect(project.locator('button')).not.toHaveAttribute('data-cv-chat-link', /.*/);
  const search = page.getByRole('searchbox', { name: 'Search or start a new chat' });
  await search.fill('PROJETO EXEMPLO');
  await expect(project).toBeVisible();
  await expect(page.locator('a[href="/c/fixture-alpha"]')).toBeHidden();
  await search.fill('abrir opções');
  await expect(project).toBeHidden();
  await search.fill('');
  await page.locator('.cv-filters').getByRole('button', { name: 'Projects', exact: true }).click();
  await expect(project).toBeVisible();
  await expect(page.locator('[data-app-action-sidebar-thread-row]')).toBeHidden();
  await preferences(page, { enabled: false });
  await expect(page.locator('[data-sidebar-wordmark]')).toBeVisible();
  await expect(page.locator('a[href="/c/fixture-alpha"]')).toBeVisible();
  await expect(page.locator('[data-app-action-sidebar-thread-row]')).toBeVisible();
  await expect(project.locator('[data-cv-chat-link]')).toHaveCount(0);
  expect(await page.locator('.current-sidebar-width').evaluate(node => node.getBoundingClientRect().width)).toBe(340);
});

for (const width of [1366, 390]) {
  test(`current Work footer at ${width}px aligns with the conversation and preserves the active question and composer`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 900 });
    await loadFixture(page, 'work-thread');
    const layout = await page.evaluate(() => {
      const rect = selector => {
        const box = document.querySelector(selector).getBoundingClientRect();
        return { left: box.left, right: box.right, top: box.top, bottom: box.bottom, width: box.width, height: box.height };
      };
      return {
        main: rect('main'), header: rect('.cv-chat-header'), scroll: rect('[data-app-action-timeline-scroll]'),
        footer: rect('[data-thread-scroll-footer]'), form: rect('form[data-chatgpt-composer]'),
        question: rect('[data-composer-request-card]'), input: rect('[data-composer-input]'),
        leading: rect('[data-composer-leading-controls]'), trailing: rect('[data-composer-trailing-controls]'),
        x: getComputedStyle(document.querySelector('[data-request-input-activity-root]')).getPropertyValue('--thread-content-x').trim(),
      };
    });
    expect(layout.x).toBe('0px');
    expect(Math.abs(layout.footer.left - layout.main.left)).toBeLessThanOrEqual(1);
    expect(Math.abs(layout.footer.right - layout.main.right)).toBeLessThanOrEqual(1);
    expect(Math.abs(layout.scroll.top - layout.header.bottom)).toBeLessThanOrEqual(2);
    expect(layout.form.width).toBeGreaterThan(layout.main.width * .86);
    expect(layout.form.bottom).toBeLessThanOrEqual(900);
    expect(900 - layout.form.bottom).toBeLessThanOrEqual(20);
    expect(layout.question.top).toBeGreaterThan(layout.header.bottom);
    expect(layout.question.bottom).toBeLessThanOrEqual(layout.form.top);
    const commonRowHeight = Math.min(layout.input.bottom, layout.leading.bottom, layout.trailing.bottom) -
      Math.max(layout.input.top, layout.leading.top, layout.trailing.top);
    expect(commonRowHeight).toBeGreaterThan(14);

    const question = page.getByRole('textbox', { name: 'Resposta à pergunta', exact: true });
    await expect(question).toBeVisible();
    await expect(question).not.toHaveAttribute('data-cv-editor', /.*/);
    const editor = page.locator('[data-composer-markdown]');
    await editor.fill('Rascunho preservado durante a resposta à pergunta.');
    await question.fill('Quero revisar a estrutura.');
    await page.locator('[data-request-input-submit]').click();
    expect(await page.evaluate(() => window.fixture.requestSends)).toBe(1);
    await expect(editor).toHaveText('Rascunho preservado durante a resposta à pergunta.');
    await page.locator('form[data-chatgpt-composer] button[type="submit"]').click();
    expect(await page.evaluate(() => window.fixture.lastMessage)).toBe('Rascunho preservado durante a resposta à pergunta.');
    expect(await page.evaluate(() => window.fixture.editor === document.querySelector('[data-cv-editor]') &&
      window.fixture.form === document.querySelector('[data-cv-composer]'))).toBe(true);
    await expect(page.locator('[data-summary-panel-variant="summary"]')).toBeHidden();
    await expect(page.locator('.current-disclaimer')).toBeHidden();
    await expect(page.locator('[data-request-input-activity-root]')).not.toHaveAttribute('data-cv-native-disclaimer', /.*/);
    await expectNoHorizontalPageOverflow(page);
    await page.screenshot({ path: testInfo.outputPath(`work-thread-${width}.png`), fullPage: true, caret: 'initial' });
    await preferences(page, { nativeControls: true });
    await expect(page.locator('[data-summary-panel-variant="summary"]')).toBeVisible();
    await expect(page.locator('.current-disclaimer')).toBeVisible();
    await expect(question).toBeVisible();
  });
}

test('message and row times prefer explicit native metadata and ignore dates quoted in markdown', async ({ page }) => {
  const observed = '2026-12-06T21:35:00.000Z';
  await page.clock.setFixedTime(new Date(observed));
  await loadFixture(page, 'work-thread');
  const nativeUser = page.locator('[data-user-message-bubble][data-created-at]');
  const nativeRow = page.locator('[data-sidebar-archive-chatgpt-id="fixture-alpha"]');
  const userTime = nativeUser.locator(':scope > .cv-message-meta > time.cv-message-time');
  const rowTime = nativeRow.locator(':scope > time.cv-row-time');
  await expect(userTime).toHaveAttribute('data-cv-time-source', 'native');
  await expect(userTime).toHaveAttribute('datetime', '2026-12-06T18:04:00.000Z');
  await expect(rowTime).toHaveAttribute('data-cv-time-source', 'native');
  await expect(rowTime).toHaveAttribute('datetime', '2026-12-05T13:20:00.000Z');
  expect((await userTime.innerText()).trim()).not.toBe('');
  const timestampLayout = await nativeUser.evaluate(node => {
    const bubble = node.getBoundingClientRect();
    const metadata = node.querySelector('.cv-message-meta').getBoundingClientRect();
    const text = document.createTreeWalker(node, NodeFilter.SHOW_TEXT, {
      acceptNode: value => value.parentElement.closest('[data-cv-owned]') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
    }).nextNode();
    const range = document.createRange();
    range.selectNodeContents(text);
    return {
      inside: metadata.left >= bubble.left - 1 && metadata.right <= bubble.right + 1 &&
        metadata.top >= bubble.top - 1 && metadata.bottom <= bubble.bottom + 1,
      overlapsText: [...range.getClientRects()].some(rect =>
        Math.min(rect.right, metadata.right) - Math.max(rect.left, metadata.left) > 1 &&
        Math.min(rect.bottom, metadata.bottom) - Math.max(rect.top, metadata.top) > 1),
    };
  });
  expect(timestampLayout, 'The time and decorative ticks must fit without covering message text').toEqual({ inside: true, overlapsText: false });
  await expect(nativeUser.locator('.cv-message-checks')).toHaveAttribute('aria-hidden', 'true');

  const assistant = page.locator('[data-chatgpt-assistant-response][data-chatgpt-search-unit-key="fixture-assistant-2"]');
  const time = assistant.locator(':scope > .cv-message-meta > time.cv-message-time');
  await expect(time).toBeHidden();
  await expect(time).not.toHaveAttribute('datetime', /.*/);
  await expect(time).not.toHaveAttribute('data-cv-time-source', /.*/);
  await expect(assistant.locator('[data-markdown-text-style] time')).toHaveAttribute('datetime', '2024-01-02T09:12:00.000Z');
  await expect(assistant.locator('[data-markdown-text-style] time')).not.toHaveAttribute('data-cv-time-source', /.*/);

  // A later native metadata update reveals the original time.
  await assistant.evaluate(node => node.setAttribute('data-created-at', '2026-12-06T18:10:00.000Z'));
  await expect(time).toHaveAttribute('data-cv-time-source', 'native');
  await expect(time).toHaveAttribute('datetime', '2026-12-06T18:10:00.000Z');
  await nativeRow.evaluate(node => node.setAttribute('data-updated-at', '2026-12-06T18:11:00.000Z'));
  await expect(rowTime).toHaveAttribute('datetime', '2026-12-06T18:11:00.000Z');
  await expect(assistant.locator(':scope > .cv-message-meta')).toHaveCount(1);
  const other = page.locator('[data-chatgpt-assistant-response][data-chatgpt-search-unit-key="fixture-assistant-1"]');
  await other.evaluate(node => {
    const metadata = document.createElement('div'); metadata.setAttribute('data-message-metadata', '');
    const time = document.createElement('time'); time.dateTime = '2026-12-06T10:00:00.000Z';
    metadata.append(time); node.append(metadata);
  });
  await expect(other.locator('.cv-message-time')).toHaveAttribute('datetime', '2026-12-06T10:00:00.000Z');
  await other.locator('[data-message-metadata] time').evaluate(node => { node.dateTime = '2026-12-06T11:00:00.000Z'; });
  await expect(other.locator('.cv-message-time')).toHaveAttribute('datetime', '2026-12-06T11:00:00.000Z');
});

test('hydrated message timestamps require a matching author and an unambiguous native identity', async ({ page }) => {
  await loadFixture(page, 'classic-chat', { beforeTheme: async currentPage => {
    await currentPage.evaluate(() => {
      const [user, legacy] = document.querySelectorAll('[data-message-author-role="user"]');
      const [assistant, ambiguous] = document.querySelectorAll('[data-message-author-role="assistant"]');
      user.setAttribute('data-chatgpt-search-message-ids', 'hydrated-assistant hydrated-user');
      assistant.setAttribute('data-chatgpt-search-message-ids', 'hydrated-legacy hydrated-user hydrated-assistant');
      ambiguous.setAttribute('data-chatgpt-search-message-ids', 'hydrated-assistant hydrated-other-assistant');
      legacy.setAttribute('data-message-id', 'hydrated-legacy');
      const script = document.createElement('script');
      script.type = 'application/json';
      script.textContent = JSON.stringify({ mapping: {
        user: { message: { id: 'hydrated-user', author: { role: 'user' }, create_time: '2026-12-07T12:00:00.000Z' } },
        assistant: { message: { id: 'hydrated-assistant', author: { role: 'assistant' }, create_time: '2026-12-07T12:05:00.000Z' } },
        other: { message: { id: 'hydrated-other-assistant', author: { role: 'assistant' }, create_time: '2026-12-07T12:15:00.000Z' } },
        legacy: { message: { id: 'hydrated-legacy', create_time: '2026-12-07T12:10:00.000Z' } },
      } });
      document.head.append(script);
    });
  } });
  const users = page.locator('[data-message-author-role="user"]');
  const assistants = page.locator('[data-message-author-role="assistant"]');
  await expect(users.nth(0).locator('.cv-message-time')).toHaveAttribute('datetime', '2026-12-07T12:00:00.000Z');
  await expect(assistants.nth(0).locator('.cv-message-time')).toHaveAttribute('datetime', '2026-12-07T12:05:00.000Z');
  await expect(users.nth(1).locator('.cv-message-time')).toHaveAttribute('datetime', '2026-12-07T12:10:00.000Z');
  await expect(assistants.nth(1).locator('.cv-message-time')).toBeHidden();
  await expect(assistants.nth(1).locator('.cv-message-time')).not.toHaveAttribute('datetime', /.*/);
});

test('passive message timestamps prefer exact local props and leave ambiguous local records undated', async ({ page }) => {
  await loadFixture(page, 'classic-chat', { beforeTheme: async currentPage => {
    await currentPage.evaluate(() => {
      const [local, ambiguous] = document.querySelectorAll('[data-message-author-role="assistant"]');
      const first = { id: 'props-first', author: { role: 'assistant' }, create_time: '2026-12-07T12:05:00.000Z' };
      const second = { id: 'props-second', author: { role: 'assistant' }, create_time: '2026-12-07T12:15:00.000Z' };
      for (const node of [local, ambiguous]) node.setAttribute('data-chatgpt-search-message-ids', 'props-first props-second');
      local.__reactFiber$fixture = { tag: 5, stateNode: local, memoizedProps: {}, return: {
        tag: 0, memoizedProps: { messages: [first, second] },
      } };
      local.__reactProps$fixture = { message: first };
      ambiguous.__reactProps$fixture = { messages: [first, second] };
    });
  } });
  const assistants = page.locator('[data-message-author-role="assistant"]');
  await expect(assistants.nth(0).locator('.cv-message-time')).toHaveAttribute('datetime', '2026-12-07T12:05:00.000Z');
  await expect(assistants.nth(1).locator('.cv-message-time')).toBeHidden();
  await expect(assistants.nth(1).locator('.cv-message-time')).not.toHaveAttribute('datetime', /.*/);
});

test('missing original times stay absent through rescans and message remounts without storing history', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-06T21:35:00.000Z'));
  await loadFixture(page, 'work-thread');
  const assistant = page.locator('[data-chatgpt-assistant-response][data-chatgpt-search-unit-key="fixture-assistant-2"]');
  const messageTime = assistant.locator(':scope > .cv-message-meta > time.cv-message-time');
  const row = page.locator('[data-sidebar-archive-chatgpt-id="fixture-beta"]');
  await expect(messageTime).toBeHidden();
  await expect(row.locator(':scope > time.cv-row-time')).toHaveCount(0);
  await page.clock.setFixedTime(new Date('2026-12-06T23:55:00.000Z'));
  await row.locator('[data-thread-title]').evaluate(node => { node.textContent = 'Título renomeado'; });
  await preferences(page, { colorScheme: 'dark' });
  await assistant.evaluate(node => {
    const replacement = node.cloneNode(true);
    for (const owned of replacement.querySelectorAll('[data-cv-owned]')) owned.remove();
    for (const child of [replacement, ...replacement.querySelectorAll('*')]) {
      for (const attribute of [...child.attributes]) if (attribute.name.startsWith('data-cv-')) child.removeAttribute(attribute.name);
    }
    node.replaceWith(replacement);
  });
  await expect(messageTime).toBeHidden();
  await expect(messageTime).not.toHaveAttribute('datetime', /.*/);
  await preferences(page, { enabled: false });
  await expect(page.locator('.cv-message-meta, .cv-row-time, .cv-row-avatar')).toHaveCount(0);
  await preferences(page, { enabled: true });
  await expect(messageTime).toBeHidden();
  await expect(row.locator(':scope > .cv-row-time')).toHaveCount(0);
  const stored = await page.evaluate(() => window.__chatveilTest.getStoredValues());
  expect(Object.keys(stored)).toEqual(['chatveilSettings']);
  expect(Object.keys(stored.chatveilSettings).sort()).toEqual(['colorScheme', 'contactName', 'enabled', 'nativeControls']);
  await expect(assistant.locator('.fixture-citation-icon')).toHaveAttribute('src', /^data:image\/svg\+xml,/);
});

test('decorative avatars use the local atlas and stay consistent with the selected native conversation', async ({ page }) => {
  const atlasResponses = [];
  const remoteImages = [];
  page.on('response', response => {
    if (new URL(response.url()).pathname.endsWith('/chat-avatars.png')) atlasResponses.push(response.status());
  });
  page.on('request', request => {
    if (request.resourceType() === 'image' && /^https?:/.test(request.url()) && new URL(request.url()).origin !== 'https://chatgpt.com') remoteImages.push(request.url());
  });
  await loadFixture(page, 'work-thread');
  const alpha = page.locator('[data-sidebar-archive-chatgpt-id="fixture-alpha"]');
  const headerPhoto = page.locator('.cv-chat-header .cv-avatar .cv-photo');
  const photo = alpha.locator(':scope > .cv-row-avatar .cv-photo');
  await expect(photo).toHaveCount(1);
  await expect(headerPhoto).toHaveCount(1);
  const appearance = locator => locator.evaluate(node => ({
    index: node.getAttribute('data-cv-avatar'),
    image: getComputedStyle(node).backgroundImage,
    position: getComputedStyle(node).backgroundPosition,
  }));
  const first = await appearance(photo);
  expect(Number(first.index)).toBeGreaterThanOrEqual(0);
  expect(Number(first.index)).toBeLessThan(16);
  expect(first.image).toMatch(/https:\/\/chatgpt\.com\/[^\"]*assets\/chat-avatars\.png/);
  expect(await appearance(headerPhoto)).toEqual(first);
  await expect.poll(() => atlasResponses.length).toBeGreaterThan(0);
  expect(atlasResponses.every(status => status === 200)).toBe(true);
  expect(remoteImages).toEqual([]);

  await alpha.locator('[data-thread-title]').evaluate(node => { node.textContent = 'Conversa renomeada'; });
  await preferences(page, { colorScheme: 'dark' });
  expect(await appearance(photo)).toEqual(first);
  const options = await page.locator('[data-sidebar-archive-chatgpt-id]').evaluateAll(rows => rows.map(row => ({
    href: row.querySelector('a[href]')?.getAttribute('href'),
    index: row.querySelector('.cv-photo')?.getAttribute('data-cv-avatar'),
  })));
  const next = options.find(option => option.href && option.index !== first.index);
  expect(next, 'Different conversations should have a useful variety of decorative avatars').toBeTruthy();
  await page.evaluate(href => {
    for (const link of document.querySelectorAll('#app-shell-sidebar a[aria-current]')) link.removeAttribute('aria-current');
    document.querySelector(`#app-shell-sidebar a[href="${href}"]`).setAttribute('aria-current', 'page');
    history.pushState({}, '', href);
    document.querySelector('#app-shell-sidebar').append(document.createElement('span'));
  }, next.href);
  await expect(headerPhoto).toHaveAttribute('data-cv-avatar', next.index);
  const counts = await page.locator('[data-cv-chat-row]').evaluateAll(rows => rows.map(row => ({
    avatars: row.querySelectorAll(':scope > .cv-row-avatar').length,
    times: row.querySelectorAll(':scope > .cv-row-time').length,
  })));
  expect(counts.every(count => count.avatars === 1 && count.times <= 1)).toBe(true);
  const initialPictures = await page.locator('.cv-row-avatar .cv-photo').evaluateAll(nodes => nodes.map(n => n.dataset.cvAvatar));
  expect(new Set(initialPictures).size).toBe(initialPictures.length);
  await page.evaluate(() => {
    const list = document.querySelector('[data-app-action-sidebar-scroll]');
    for (let i = 0; i < 30; i++) {
      const row = document.createElement('div'); row.setAttribute('data-sidebar-item', '');
      const link = document.createElement('a'); link.href = `/c/additional-${i}`; link.textContent = `Additional ${i}`;
      row.append(link); list.append(row);
    }
  });
  await expect(page.locator('.cv-row-avatar .cv-photo')).toHaveCount(initialPictures.length + 30);
  const allPictures = await page.locator('.cv-row-avatar .cv-photo').evaluateAll(nodes => nodes.map(n => n.dataset.cvAvatar));
  expect(new Set(allPictures).size).toBe(allPictures.length);
  await expect(page.locator('.cv-row-avatar .cv-photo > svg').first()).toBeAttached();
  expect(await appearance(photo)).toEqual(first);
  expect(remoteImages).toEqual([]);
});

test('native task identities keep distinct photos through renaming and follow recycled IDs or links', async ({ page }) => {
  await loadFixture(page, 'work-thread', { beforeTheme: async currentPage => {
    await currentPage.evaluate(() => {
      const linked = document.querySelector('[data-app-action-sidebar-thread-row]');
      linked.setAttribute('data-fixture-linked-task', '');
      for (const suffix of ['a', 'b']) {
        const row = document.createElement('div');
        row.setAttribute('data-app-action-sidebar-thread-row', '');
        row.setAttribute('data-app-action-sidebar-thread-id', `stable-task-${suffix}`);
        row.setAttribute('data-fixture-task', suffix);
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = 'Same title';
        row.append(button);
        linked.parentElement.append(row);
      }
      const script = document.createElement('script');
      script.type = 'application/json';
      script.textContent = JSON.stringify({ conversations: ['a', 'b', 'c'].map((suffix, index) => ({
        id: `stable-task-${suffix}`, title: 'Same title', create_time: '2026-12-07T12:00:00.000Z',
        update_time: `2026-12-07T12:${String(index * 5).padStart(2, '0')}:00.000Z`,
      })) });
      document.head.append(script);
    });
  } });
  const first = page.locator('[data-fixture-task="a"]');
  const second = page.locator('[data-fixture-task="b"]');
  const firstPhoto = first.locator('.cv-row-avatar .cv-photo');
  const secondPhoto = second.locator('.cv-row-avatar .cv-photo');
  await expect(firstPhoto).toHaveAttribute('data-cv-avatar', /\d+/);
  await expect(secondPhoto).toHaveAttribute('data-cv-avatar', /\d+/);
  const initial = await firstPhoto.getAttribute('data-cv-avatar');
  const other = await secondPhoto.getAttribute('data-cv-avatar');
  expect(initial).not.toBe(other);
  await first.locator(':scope > button').evaluate(button => { button.firstChild.nodeValue = 'Renamed title'; });
  await expect(first).toHaveAttribute('data-cv-initial', 'R');
  await expect(firstPhoto).toHaveAttribute('data-cv-avatar', initial);
  await first.evaluate(row => row.setAttribute('data-app-action-sidebar-thread-id', 'stable-task-c'));
  await expect(first.locator('.cv-row-time')).toHaveAttribute('datetime', '2026-12-07T12:10:00.000Z');
  await expect(firstPhoto).not.toHaveAttribute('data-cv-avatar', initial);
  await expect(firstPhoto).not.toHaveAttribute('data-cv-avatar', other);
  await first.evaluate(row => row.setAttribute('data-app-action-sidebar-thread-id', 'stable-task-a'));
  await expect(firstPhoto).toHaveAttribute('data-cv-avatar', initial);

  const linked = page.locator('[data-fixture-linked-task]');
  const linkedPhoto = linked.locator('.cv-row-avatar .cv-photo');
  const originalLinkPhoto = await linkedPhoto.getAttribute('data-cv-avatar');
  await linked.locator('a').evaluate(anchor => anchor.setAttribute('href', '/local/fixture-task-recycled'));
  await expect(linkedPhoto).not.toHaveAttribute('data-cv-avatar', originalLinkPhoto);
  await linked.locator('a').evaluate(anchor => anchor.setAttribute('href', '/local/fixture-task'));
  await expect(linkedPhoto).toHaveAttribute('data-cv-avatar', originalLinkPhoto);
});

test('emoji insertion preserves the native contenteditable caret, input events, undo and submit handler', async ({ page }) => {
  await loadFixture(page, 'work-thread');
  const editor = page.locator('[data-composer-markdown]');
  await editor.fill('Olá mundo.');
  await editor.evaluate(node => {
    window.fixture.emojiInputEvents = [];
    node.addEventListener('input', event => window.fixture.emojiInputEvents.push(event.inputType));
    const range = document.createRange();
    const text = document.createTreeWalker(node, NodeFilter.SHOW_TEXT).nextNode();
    range.setStart(text, 4);
    range.collapse(true);
    const selection = getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
  });
  const trigger = page.locator('.cv-emoji-button');
  await trigger.click();
  const picker = page.locator('.cv-emoji-popover[role="dialog"]');
  await expect(picker).toBeVisible();
  // Opening focuses the first emoji. Picking another must survive the native
  // focusout/focusin transition until its click inserts at the saved caret.
  await picker.locator('[data-cv-emoji="😀"]').click();
  await expect(editor).toHaveText('Olá 😀mundo.');
  await expect(editor).toBeFocused();
  await expect(picker).toBeHidden();
  expect(await page.evaluate(() => window.fixture.emojiInputEvents.length)).toBeGreaterThan(0);
  expect(await page.evaluate(() => window.fixture.sends)).toBe(0);
  expect(await page.evaluate(() => window.fixture.editor === document.querySelector('[data-composer-markdown]'))).toBe(true);
  await page.keyboard.press('Control+z');
  await expect(editor).toHaveText('Olá mundo.');
  await trigger.click();
  await picker.locator('[data-cv-emoji="❤️"]').click();
  await expect(editor).toHaveText('Olá ❤️mundo.');
  await page.locator('form[data-chatgpt-composer] button[type="submit"]').click();
  expect(await page.evaluate(() => window.fixture.sends)).toBe(1);
  expect(await page.evaluate(() => window.fixture.lastMessage)).toBe('Olá ❤️mundo.');
});

test('emoji picker restores keyboard focus on Escape and preserves the native attachment control', async ({ page }) => {
  await loadFixture(page, 'work-home');
  const attach = page.getByRole('button', { name: 'Adicionar arquivos e mais', exact: true });
  await attach.evaluate(node => {
    window.fixture.attachmentClicks = 0;
    window.fixture.attachmentNode = node;
    node.addEventListener('click', () => { window.fixture.attachmentClicks += 1; });
  });
  const trigger = page.locator('.cv-emoji-button');
  await expect(trigger).toHaveCount(1);
  await trigger.focus();
  await page.keyboard.press('Enter');
  const picker = page.locator('.cv-emoji-popover[role="dialog"]');
  await expect(picker).toBeVisible();
  await expect(picker.locator('.cv-emoji-choice').first()).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(picker.locator('[data-cv-emoji="😀"]')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-cv-editor]')).toHaveText('😀');
  await expect(picker).toBeHidden();
  expect(await page.evaluate(() => window.fixture.sends)).toBe(0);
  await trigger.focus();
  await page.keyboard.press('Enter');
  await expect(picker).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(picker).toBeHidden();
  await expect(trigger).toBeFocused();
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await preferences(page, { colorScheme: 'dark' });
  await preferences(page, { nativeControls: true });
  await expect(trigger).toHaveCount(1);
  await expect(attach).toHaveCount(1);
  await attach.click();
  expect(await page.evaluate(() => window.fixture.attachmentClicks)).toBe(1);
  expect(await page.evaluate(() => window.fixture.attachmentNode === document.querySelector('[data-composer-navigation-target="add-context"]'))).toBe(true);
  expect(await page.evaluate(() => window.fixture.sends)).toBe(0);
  await preferences(page, { enabled: false });
  await expect(page.locator('.cv-emoji-button, .cv-emoji-popover')).toHaveCount(0);
  await expect(attach).toBeVisible();
});

test('emoji insertion replaces a native textarea selection and dispatches input without submitting', async ({ page }) => {
  // Older ChatGPT layouts used a textarea in this same native footer. Keep the
  // classic shell and handlers; change only the editor representation.
  const html = fs.readFileSync(path.join(__dirname, 'fixtures/classic-chat.html'), 'utf8')
    .replace(/<div id="prompt-textarea"[^>]*><\/div>/,
      '<textarea id="prompt-textarea" aria-label="Message ChatGPT">A small draft.</textarea>')
    .replace('window.fixture.editor.textContent.trim()', 'window.fixture.editor.value')
    .replace("window.fixture.form = document.getElementById('native-composer');",
      "window.fixture.form = document.getElementById('native-composer');\nwindow.fixture.inputs = 0;\nwindow.fixture.editor.addEventListener('input', () => window.fixture.inputs++);");
  await loadFixture(page, 'unused', { html });
  const editor = page.locator('textarea');
  await editor.focus();
  await editor.evaluate(node => node.setSelectionRange(2, 7));
  await page.locator('.cv-emoji-button').click();
  await page.locator('.cv-emoji-popover [data-cv-emoji="🙂"]').click();
  await expect(editor).toHaveValue('A 🙂 draft.');
  await expect(editor).toBeFocused();
  expect(await page.evaluate(() => window.fixture.inputs)).toBeGreaterThan(0);
  expect(await page.evaluate(() => window.fixture.sends)).toBe(0);
  expect(await editor.evaluate(node => [node.selectionStart, node.selectionEnd])).toEqual([4, 4]);
  await preferences(page, { enabled: false });
  await expect(editor).toHaveValue('A 🙂 draft.');
  await expect(editor).toHaveAttribute('aria-label', 'Message ChatGPT');
  await page.getByRole('button', { name: 'Send message', exact: true }).click();
  expect(await page.evaluate(() => window.fixture.sends)).toBe(1);
  expect(await page.evaluate(() => window.fixture.lastMessage)).toBe('A 🙂 draft.');
});

test('live Work activity has its own bubble before the final response and grows without replacing native controls', async ({ page }, testInfo) => {
  await loadFixture(page, 'work-thread', {
    beforeTheme: async fixturePage => fixturePage.evaluate(() => {
      const response = document.querySelector('[data-chatgpt-assistant-response][data-chatgpt-search-unit-key="fixture-assistant-2"]');
      window.fixture.pendingFinal = response.parentElement;
      window.fixture.pendingFinal.remove();
    }),
  });
  const activity = page.locator('#fixture-live-activity');
  await expect(activity).toHaveAttribute('data-cv-stream', /.*/);
  await expect(activity).not.toHaveAttribute('data-cv-message', /.*/);
  await expect(page.locator('[data-cv-message]')).toHaveCount(3);
  expect(await activity.evaluate(node => getComputedStyle(node).backgroundColor)).not.toBe('rgba(0, 0, 0, 0)');
  expect(await activity.evaluate(node => getComputedStyle(node.parentElement).display)).toBe('contents');
  await expect(activity.locator('[data-cv-message], [data-cv-editor], form')).toHaveCount(0);
  const firstHeight = (await activity.boundingBox()).height;
  await page.evaluate(() => {
    window.fixture.activityText.appendData(' Conferindo a organização e mantendo os controles disponíveis.'.repeat(8));
    const next = document.createElement('p');
    next.textContent = 'A revisão avançou para a próxima etapa.';
    window.fixture.activity.querySelector('.current-stream-progress').append(next);
  });
  await expect.poll(async () => (await activity.boundingBox()).height - firstHeight).toBeGreaterThan(20);
  expect(await page.evaluate(() => window.fixture.activity === document.getElementById('fixture-live-activity') &&
    window.fixture.activityText === window.fixture.activity.querySelector('p').firstChild)).toBe(true);
  await activity.getByRole('button', { name: 'Mostrar itens revisados', exact: true }).click();
  expect(await page.evaluate(() => window.fixture.activityClicks)).toBe(1);

  await page.evaluate(() => {
    const spacing = window.fixture.activity.closest('[data-spacing]');
    spacing.append(window.fixture.pendingFinal);
  });
  const final = page.locator('[data-chatgpt-assistant-response][data-chatgpt-search-unit-key="fixture-assistant-2"]');
  await expect(final).toHaveAttribute('data-cv-message', 'assistant');
  await expect(page.locator('[data-cv-message]')).toHaveCount(4);
  await expect(page.locator('[data-cv-stream]')).toHaveCount(1);
  await expect(final.locator('[data-cv-stream]')).toHaveCount(0);
  const geometry = await page.evaluate(() => {
    const turn = window.fixture.activity.closest('[data-virtualized-turn]');
    const rect = node => {
      const box = node.getBoundingClientRect();
      return { top: box.top, bottom: box.bottom };
    };
    return {
      turn: rect(turn), user: rect(turn.querySelector('[data-user-message-bubble]')),
      activity: rect(window.fixture.activity), final: rect(turn.querySelector('[data-chatgpt-assistant-response]')),
      prefix: getComputedStyle(document.querySelector('.current-virtual-window')).marginTop,
    };
  });
  expect(geometry.activity.top).toBeGreaterThanOrEqual(geometry.user.bottom);
  expect(geometry.final.top).toBeGreaterThanOrEqual(geometry.activity.bottom);
  expect(geometry.final.bottom).toBeLessThanOrEqual(geometry.turn.bottom + 1);
  expect(geometry.prefix).toBe('180px');
  await expectNoHorizontalPageOverflow(page);
  await page.screenshot({ path: testInfo.outputPath('work-live-activity.png'), fullPage: true, caret: 'initial' });
  await preferences(page, { enabled: false });
  await expect(page.locator('[data-cv-stream], [data-cv-owned]')).toHaveCount(0);
  const differences = await page.evaluate(() => window.__nativeNodes.filter(({ node, attributes }) =>
    JSON.stringify(attributes) !== JSON.stringify([...node.attributes].map(attribute => [attribute.name, attribute.value]).sort())
  ).map(({ node }) => node.tagName));
  expect(differences, 'Activity styling must restore all original native attributes').toEqual([]);
  expect(await page.evaluate(() => window.fixture.activity.isConnected && window.fixture.pendingFinal.isConnected)).toBe(true);
  // Restoring the intentionally fixed native turn sizes does not run the real
  // application's virtualizer callbacks. Verify the retained listener directly;
  // a real pointer click was already exercised while the theme was active.
  await activity.getByRole('button', { name: 'Mostrar itens revisados', exact: true }).evaluate(node => node.click());
  expect(await page.evaluate(() => window.fixture.activityClicks)).toBe(2);
});

test('header voice action delegates once to the native control and Send to Stop reuse restores the native icon', async ({ page }) => {
  await loadFixture(page, 'work-thread');
  await expect(page.locator('.cv-header-voice')).toHaveCount(0);
  await page.evaluate(() => {
    const voice = document.createElement('button');
    voice.id = 'fixture-native-voice';
    voice.type = 'button';
    voice.setAttribute('aria-label', 'Start voice mode');
    voice.textContent = 'Voice';
    window.fixture.voice = voice;
    window.fixture.voiceClicks = 0;
    voice.addEventListener('click', () => { window.fixture.voiceClicks += 1; });
    document.querySelector('[data-composer-trailing-controls]').append(voice);
    const send = document.querySelector('form[data-chatgpt-composer] button[type="submit"]');
    send.id = 'fixture-reused-send';
    window.fixture.sendButton = send;
    window.fixture.stopClicks = 0;
    send.addEventListener('click', () => {
      if (send.getAttribute('data-testid') === 'stop-button') window.fixture.stopClicks += 1;
    });
  });
  const proxy = page.locator('.cv-header-voice');
  const voice = page.locator('#fixture-native-voice');
  await expect(proxy).toBeVisible();
  await expect(voice).toBeHidden();
  await proxy.click();
  expect(await page.evaluate(() => window.fixture.voiceClicks)).toBe(1);
  expect(await page.evaluate(() => window.fixture.sends)).toBe(0);
  await preferences(page, { nativeControls: true });
  await expect(voice).toBeVisible();
  await voice.click();
  expect(await page.evaluate(() => window.fixture.voiceClicks)).toBe(2);
  await preferences(page, { nativeControls: false });
  await expect(voice).toBeHidden();
  await voice.evaluate(node => { node.disabled = true; });
  await expect(proxy).toBeHidden();
  await voice.evaluate(node => { node.disabled = false; });
  await expect(proxy).toBeVisible();
  await expect(voice).toBeHidden();
  await proxy.click();
  expect(await page.evaluate(() => window.fixture.voiceClicks)).toBe(3);
  expect(await page.evaluate(() => window.fixture.voice === document.getElementById('fixture-native-voice'))).toBe(true);

  const send = page.locator('#fixture-reused-send');
  await expect(send.locator(':scope > .cv-replacement-glyph[data-cv-glyph="send"]')).toHaveCount(1);
  await expect(send.locator(':scope > svg')).toBeHidden();
  await send.evaluate(node => {
    node.type = 'button';
    node.setAttribute('aria-label', 'Stop generating');
    node.setAttribute('data-testid', 'stop-button');
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', '20'); svg.setAttribute('height', '20');
    const square = document.createElementNS(svg.namespaceURI, 'rect');
    square.setAttribute('x', '6'); square.setAttribute('y', '6');
    square.setAttribute('width', '12'); square.setAttribute('height', '12');
    svg.append(square);
    node.querySelector(':scope > svg').replaceWith(svg);
  });
  await expect(send.locator(':scope > .cv-replacement-glyph')).toHaveCount(0);
  await expect(send).not.toHaveAttribute('data-cv-send-control', /.*/);
  await expect(send.locator(':scope > svg')).toBeVisible();
  await expect(send.locator(':scope > svg')).not.toHaveAttribute('data-cv-native-glyph', /.*/);
  await send.click();
  expect(await page.evaluate(() => window.fixture.stopClicks)).toBe(1);
  expect(await page.evaluate(() => window.fixture.sends)).toBe(0);

  await send.evaluate(node => {
    node.type = 'submit';
    node.setAttribute('aria-label', 'Enviar');
    node.setAttribute('data-testid', 'send-button');
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', '20'); svg.setAttribute('height', '20');
    const path = document.createElementNS(svg.namespaceURI, 'path');
    path.setAttribute('d', 'M12 4v16M5 11l7-7 7 7');
    svg.append(path);
    node.querySelector(':scope > svg').replaceWith(svg);
  });
  await expect(send.locator(':scope > .cv-replacement-glyph[data-cv-glyph="send"]')).toHaveCount(1);
  await expect(send.locator(':scope > svg')).toBeHidden();
  // React may replace only the native icon while retaining the Send button.
  await send.evaluate(node => {
    const original = node.querySelector(':scope > svg');
    const remounted = original.cloneNode(true);
    remounted.removeAttribute('data-cv-native-glyph');
    original.replaceWith(remounted);
  });
  await expect(send.locator(':scope > svg')).toBeHidden();
  await expect(send.locator(':scope > .cv-replacement-glyph')).toHaveCount(1);
  await page.locator('[data-composer-markdown]').fill('Native actions remain connected.');
  await send.click();
  expect(await page.evaluate(() => window.fixture.sends)).toBe(1);
  expect(await page.evaluate(() => window.fixture.lastMessage)).toBe('Native actions remain connected.');
  expect(await page.evaluate(() => window.fixture.sendButton === document.getElementById('fixture-reused-send'))).toBe(true);
  await preferences(page, { enabled: false });
  await expect(page.locator('.cv-header-voice, .cv-replacement-glyph')).toHaveCount(0);
  await expect(voice).toBeVisible();
  await expect(send.locator(':scope > svg')).toBeVisible();
});


test('SPA navigation preserves the theme and exact local times without history or session requests', async ({page}) => {
  const requests = [];
  page.on('request', req => {
    if (/\/(?:backend-api|api)\//.test(new URL(req.url()).pathname)) requests.push(req.url());
  });
  await loadFixture(page, 'work-thread');
  const first = 'b9d33108-c090-4317-a901-ac7bb40ad09a';
  const second = 'd43355e1-5bd2-40bf-a022-17cf909d1c6f';
  await page.evaluate(id => {
    history.pushState({}, '', '/c/' + id);
    document.querySelector('[data-chatgpt-assistant-response]').setAttribute('data-created-at', '2023-11-14T22:15:00.000Z');
  }, first);
  await expect(page.locator('[data-cv-message="assistant"] .cv-message-time:not([hidden])').first()).toHaveAttribute('datetime', '2023-11-14T22:15:00.000Z');
  await page.evaluate(id => { history.pushState({}, '', '/c/' + id); document.querySelector('main').remove(); }, second);
  await page.waitForTimeout(350);
  await expect(page.locator('html')).toHaveAttribute('data-cv-active', 'true');
  await page.evaluate(() => {
    document.body.insertAdjacentHTML('beforeend', '<main data-app-shell-main-surface="browser"><div data-virtualized-turn><div data-chatgpt-assistant-response data-chatgpt-search-message-ids="second-assistant" data-created-at="2024-07-03T09:48:20.000Z"><p>Second response</p></div></div><form><div data-composer-markdown contenteditable="true"></div><button type="submit">Send</button></form></main>');
  });
  await expect(page.locator('[data-cv-message="assistant"] .cv-message-time:not([hidden])')).toHaveAttribute('datetime', '2024-07-03T09:48:20.000Z');
  await expect(page.locator('.cv-chat-header')).toHaveCount(1);
  expect(requests).toEqual([]);
  await page.evaluate(() => { history.pushState({}, '', '/auth/login'); document.body.append(document.createElement('div')); });
  await expect(page.locator('html')).not.toHaveAttribute('data-cv-active', 'true');
});



test('v0.7.3: route-only navigation, overlapping surfaces and a delayed remount preserve the active theme', async ({ page }) => {
  await loadFixture(page, 'classic-chat');
  await page.evaluate(() => {
    history.pushState({}, '', '/c/algorithms');
    const old = document.querySelector('#native-main');
    old.style.display = 'none';
    document.querySelector('#app').insertAdjacentHTML('beforeend', `
      <div id="next-surface" role="main" data-app-shell-main-surface="browser" style="flex:1">
        <div data-message-author-role="assistant"><p>Second conversation</p></div>
        <form><div contenteditable="true" data-composer-markdown>Preserved draft</div><button type="submit">Send</button></form>
      </div>`);
    document.documentElement.removeAttribute('data-cv-active');
  });
  await expect(page.locator('#next-surface')).toHaveAttribute('data-cv-main', /.*/);
  await expect(page.locator('#next-surface .cv-chat-header')).toHaveCount(1);
  await expect(page.locator('#next-surface [data-cv-message]')).toHaveCount(1);
  await expect(page.locator('#native-main')).not.toHaveAttribute('data-cv-main', /.*/);
  await expect(page.locator('#native-main .cv-chat-header')).toHaveCount(0);
  await expect(page.locator('#next-surface [contenteditable]')).toHaveText('Preserved draft');
  await page.evaluate(() => {
    history.pushState({}, '', '/c/recipes');
    document.querySelector('#next-surface').remove();
    document.documentElement.removeAttribute('data-cv-active');
  });
  await expect(page.locator('html')).toHaveAttribute('data-cv-active', 'true');
  await page.waitForTimeout(800);
  await expect(page.locator('html')).toHaveAttribute('data-cv-active', 'true');
  await page.evaluate(() => {
    document.querySelector('#native-main').style.display = '';
    history.pushState({}, '', '/c/weekend');
  });
  await expect(page.locator('#native-main > .cv-chat-header')).toHaveCount(1);
  await expect(page.locator('.cv-chat-header')).toHaveCount(1);
  await expect(page.locator('#prompt-textarea')).toHaveAttribute('data-cv-editor', /.*/);
  await page.evaluate(() => history.pushState({}, '', '/auth/login'));
  await expect(page.locator('html')).not.toHaveAttribute('data-cv-active', 'true');
  await expect(page.locator('.cv-chat-header')).toHaveCount(0);
});

test('v0.7.3: a single unread badge replaces native unlabelled purple dots without hiding unrelated icons', async ({ page }) => {
  await loadFixture(page, 'classic-chat');
  await page.evaluate(() => {
    const row = document.querySelector('a[href="/c/algorithms"]').closest('li');
    row.setAttribute('data-sidebar-indicator', 'unread');
    row.insertAdjacentHTML('beforeend', `
      <span id="native-purple" aria-hidden="true" style="display:inline-block;width:8px;height:8px;border-radius:50%;background-color:rgb(151,71,255)"></span>
      <span id="semantic-purple" aria-hidden="true" data-sidebar-unread-indicator="true" style="display:inline-block;width:8px;height:8px;border-radius:50%;background-color:purple"></span>
      <span id="unrelated-orange" aria-hidden="true" style="display:inline-block;width:8px;height:8px;border-radius:50%;background-color:orange"></span>`);
  });
  const row = page.locator('li').filter({has:page.locator('a[href="/c/algorithms"]')});
  await expect(row.locator(':scope > .cv-unread-badge')).toHaveCount(1);
  await expect(page.locator('#native-purple')).toBeHidden();
  await expect(page.locator('#semantic-purple')).toBeHidden();
  await expect(page.locator('#unrelated-orange')).toBeVisible();
  await page.locator('#native-purple').evaluate(node => { node.style.backgroundColor = 'orange'; });
  await expect(page.locator('#native-purple')).toBeVisible();
  await row.evaluate(node => { node.removeAttribute('data-sidebar-indicator'); node.querySelector('#semantic-purple').remove(); });
  await expect(row.locator('.cv-unread-badge')).toHaveCount(0);
  await expect(page.locator('#native-purple')).not.toHaveAttribute('data-cv-row-unread-native', /.*/);
});


test('v0.7.4: native Radix message and chat menus open via keyboard semantics and expose the actual message time', async ({page}) => {
  await loadFixture(page, 'classic-chat', {beforeTheme: async page => {
    await page.evaluate(() => {
      const message = document.querySelector('[data-message-author-role="assistant"]');
      message.setAttribute('data-message-id', 'native-menu-test');
      const bar = message.parentElement.querySelector('.native-actions');
      const more = document.createElement('button');
      more.id = 'radix-message-test';
      more.type = 'button';
      more.setAttribute('aria-label', 'More actions');
      more.setAttribute('aria-haspopup', 'menu');
      more.setAttribute('aria-expanded', 'false');
      bar.append(more);
      const chat = document.createElement('button');
      chat.id = 'radix-chat-test';
      chat.type = 'button';
      chat.setAttribute('aria-label', 'Chat actions');
      chat.setAttribute('aria-haspopup', 'menu');
      chat.setAttribute('aria-expanded', 'false');
      document.querySelector('#page-header').append(chat);
      for (const trigger of [more, chat]) {
        trigger.addEventListener('keydown', e => {
          if (e.key !== 'ArrowDown') return;
          e.preventDefault();
          trigger.setAttribute('aria-expanded', 'true');
          const menu = document.createElement('div');
          menu.setAttribute('role', 'menu');
          menu.setAttribute('data-state', 'open');
          menu.setAttribute('aria-labelledby', trigger.id);
          Object.assign(menu.style, {position:'fixed',top:'90px',left:'400px',zIndex:99999,padding:'12px',background:'transparent'});
          if (trigger === more) {
            const time = document.createElement('div');
            time.textContent = '7 de dezembro de 2026 às 13:05';
            menu.append(time);
          }
          const action = document.createElement('button');
          action.type = 'button'; action.textContent = 'Original action'; action.setAttribute('role','menuitem');
          action.addEventListener('click', () => {menu.remove(); trigger.setAttribute('aria-expanded', 'false');});
          menu.append(action); document.body.append(menu);
        });
      }
    });
  }});
  const msg = page.locator('[data-message-id="native-menu-test"]');
  await msg.hover();
  await msg.locator('.cv-message-menu-button').click();
  const original = page.locator('[role="menu"][aria-labelledby="radix-message-test"]');
  await expect(original).toBeVisible();
  await expect(page.locator('.cv-message-menu')).toHaveCount(0);
  await expect(msg.locator('.cv-message-time')).toHaveText('13:05');
  await expect(msg.locator('.cv-message-time')).toHaveAttribute('data-cv-time-source','native-menu');
  await expect(msg.locator('.cv-message-time')).not.toHaveAttribute('datetime',/.*/);
  await original.getByText('Original action').click();
  await expect(original).toHaveCount(0);
  await page.locator('[data-cv-menu-scope="chat"] .cv-menu-toggle').click();
  await page.locator('[data-cv-menu-scope="chat"] button[aria-label="Chat actions"]').click();
  const chat = page.locator('[role="menu"][aria-labelledby="radix-chat-test"]');
  await expect(chat).toBeVisible();
  await chat.getByText('Original action').click();
  await expect(chat).toHaveCount(0);
});

test('v0.7.4: only long composer text scrolls; narrow native button wrappers cannot crop Send', async ({page}) => {
  await loadFixture(page, 'work-thread', {beforeTheme: async page => {
    await page.evaluate(() => {
      const editor = document.querySelector('[data-composer-markdown][contenteditable="true"]');
      const form = editor.closest('form');
      const send = form.querySelector('button[type="submit"], button[data-testid="send-button"]');
      const wrapper = document.createElement('div');
      wrapper.id = 'narrow-native-send-wrapper';
      Object.assign(wrapper.style, {width:'24px',height:'24px',overflow:'hidden'});
      send.before(wrapper); wrapper.append(send);
      Object.assign(form.style, {maxHeight:'60px',overflow:'auto'});
    });
  }});
  const editor = page.locator('[data-cv-editor]');
  await editor.fill(Array.from({length:35}, (_, i) => 'Long draft line '+i).join('\n'));
  const measured = await editor.evaluate(node => {
    const form = node.closest('form');
    const wrapper = document.getElementById('narrow-native-send-wrapper');
    const send = wrapper.querySelector('button');
    return { scrolls: node.scrollHeight > node.clientHeight, editorOverflow:getComputedStyle(node).overflowY,
      formOverflow:getComputedStyle(form).overflowY, wrapperOverflow:getComputedStyle(wrapper).overflow,
      wrapperWidth:wrapper.clientWidth, sendWidth:send.clientWidth, sendHeight:send.clientHeight };
  });
  expect(measured.scrolls).toBe(true);
  expect(measured.editorOverflow).toBe('auto');
  expect(measured.formOverflow).toBe('visible');
  expect(measured.wrapperOverflow).toBe('visible');
  expect(measured.wrapperWidth).toBeGreaterThanOrEqual(40);
  expect(measured.sendWidth).toBe(40);
  expect(measured.sendHeight).toBe(40);
});

test('v1.0: rich tables stay inside the message and scroll independently on wide and narrow screens', async ({page}) => {
  await loadFixture(page, 'work-thread');
  await page.evaluate(() => {
    const message = document.querySelector('[data-chatgpt-assistant-response]');
    const wrapper = document.createElement('div');
    wrapper.setAttribute('data-d-component', 'table');
    wrapper.style.cssText = 'width: calc(100% + 236px); margin-inline: -118px;';
    const viewport = document.createElement('div');
    viewport.setAttribute('data-d-table-viewport', '');
    viewport.style.cssText = 'width: 100%; padding-inline: 118px;';
    const table = document.createElement('table');
    table.style.minWidth = '1800px';
    const row = table.insertRow();
    for(let i=0;i<12;i++) row.insertCell().textContent = 'Wide synthetic column ' + i;
    viewport.append(table);
    wrapper.append(viewport);
    message.append(wrapper);
  });
  for (const width of [1366,768,390]) {
    await page.setViewportSize({width,height:850});
    const viewport = page.locator('[data-d-table-viewport]').last();
    await expect(viewport).toBeVisible();
    await expect.poll(() => viewport.evaluate(node => {
      const bubble=node.closest('[data-cv-message]');
      if(!bubble)return false;
      const a=node.getBoundingClientRect(), b=bubble.getBoundingClientRect();
      return a.left>=b.left-2 && a.right<=b.right+2 && getComputedStyle(node).overflowX==='auto';
    })).toBe(true);
  }
});


test('v1.0.1: pointer-driven native menus recover distinct clocks, including lazy nested labels', async ({page}) => {
  await loadFixture(page, 'classic-chat', {beforeTheme: async page => {
    await page.evaluate(() => {
      const messages = [...document.querySelectorAll('[data-message-author-role="assistant"]')];
      for (const [i, message] of messages.entries()) {
        message.setAttribute('data-message-id', 'native-clock-' + i);
        const trigger = document.createElement('button');
        trigger.type = 'button'; trigger.id = 'radix-native-clock-' + i;
        trigger.setAttribute('aria-label', 'More actions');
        trigger.setAttribute('aria-haspopup', 'menu'); trigger.setAttribute('aria-expanded', 'false');
        trigger.setAttribute('data-state', 'closed');
        message.parentElement.querySelector('.native-actions').append(trigger);
        if (i === 0) trigger.__reactProps$synthetic = {children: {props: {children: [{props: {children: 'Created 7 December 2026, 1:05 PM'}}, {props: {children: 'Try again'}}]}}};
        trigger.addEventListener('pointerdown', event => {
          if (event.button !== 0 || event.ctrlKey) return;
          event.preventDefault();
          trigger.setAttribute('aria-expanded', 'true'); trigger.setAttribute('data-state', 'open');
          setTimeout(() => {
            const menu = document.createElement('div');
            menu.id = 'clock-menu-' + i; menu.setAttribute('role', 'menu'); menu.setAttribute('data-state', 'open');
            menu.setAttribute('aria-labelledby', trigger.id);
            trigger.setAttribute('aria-controls', menu.id);
            Object.assign(menu.style,{position:'fixed',top:'90px',left:'400px',zIndex:99999,background:'white',padding:'12px'});
            const stamp = document.createElement('div');
            stamp.setAttribute('role','menuitem');
            stamp.insertAdjacentHTML('beforeend','<span><span>7 de dezembro de 2026, </span><span>14:37</span></span>');
            menu.append(stamp);
            const close = document.createElement('button'); close.type = 'button'; close.textContent = 'Native action'; close.setAttribute('role','menuitem');
            close.addEventListener('click',() => { menu.remove(); trigger.setAttribute('aria-expanded','false'); trigger.setAttribute('data-state','closed'); });
            menu.append(close); document.body.append(menu);
          }, 80);
        });
      }
      const chat = document.createElement('button'); chat.type='button'; chat.id='radix-pointer-chat';
      chat.setAttribute('aria-label','Chat actions'); chat.setAttribute('aria-haspopup','menu'); chat.setAttribute('aria-expanded','false'); chat.setAttribute('data-state','closed');
      document.querySelector('#page-header').append(chat);
      chat.addEventListener('pointerdown', event => {
        event.preventDefault(); chat.setAttribute('aria-expanded','true'); chat.setAttribute('data-state','open');
        const menu = document.createElement('div'); menu.id='pointer-chat-menu'; menu.setAttribute('role','menu'); menu.setAttribute('data-state','open'); menu.setAttribute('aria-labelledby',chat.id);
        Object.assign(menu.style,{position:'fixed',top:'90px',left:'400px',zIndex:99999,background:'white',padding:'12px'});
        const item=document.createElement('button'); item.type='button'; item.textContent='Original chat action';
        item.addEventListener('click',()=>{menu.remove();chat.setAttribute('aria-expanded','false');chat.setAttribute('data-state','closed');});
        menu.append(item);document.body.append(menu);
      });
    });
  }});
  const first = page.locator('[data-message-id="native-clock-0"]');
  const second = page.locator('[data-message-id="native-clock-1"]');
  await expect(first.locator('.cv-message-time')).toHaveText('13:05');
  await expect(second.locator('.cv-message-time')).toBeHidden();
  await second.hover();
  await second.locator('.cv-message-menu-button').click();
  await expect(page.locator('#clock-menu-1')).toBeVisible();
  await expect(second.locator('.cv-message-time')).toHaveText('14:37');
  await expect(first.locator('.cv-message-time')).toHaveText('13:05');
  await page.locator('#clock-menu-1').getByText('Native action').click();
  await expect(page.locator('#clock-menu-1')).toHaveCount(0);
  await page.locator('[data-cv-menu-scope="chat"] .cv-menu-toggle').click();
  await page.locator('[data-cv-menu-scope="chat"] button[aria-label="Chat actions"]').click();
  await expect(page.locator('#pointer-chat-menu')).toBeVisible();
  await page.locator('#pointer-chat-menu').getByText('Original chat action').click();
  await expect(page.locator('#pointer-chat-menu')).toHaveCount(0);
});

test('v1.0.1: chat action fallback uses the selected row with a native browser popover', async ({page}) => {
  await loadFixture(page, 'classic-chat', {beforeTheme: async page => {
    await page.evaluate(() => {
      const row = document.querySelector('a[href="/c/weekend"]').closest('li');
      row.setAttribute('aria-current','page'); row.querySelector('a').removeAttribute('aria-current');
      const button = document.createElement('button'); button.type='button'; button.id='native-row-chat';
      button.setAttribute('aria-label','Chat actions'); button.setAttribute('aria-haspopup','menu');
      button.setAttribute('command','toggle-popover'); button.setAttribute('commandfor','native-row-menu');
      const popup = document.createElement('div'); popup.id='native-row-menu'; popup.setAttribute('popover','auto'); popup.setAttribute('data-native-menu-surface',button.id);
      const menu = document.createElement('div'); menu.setAttribute('role','menu');
      const action = document.createElement('button'); action.type='button'; action.textContent='Original rename'; action.setAttribute('role','menuitem');
      action.addEventListener('click',()=>popup.hidePopover()); menu.append(action);popup.append(menu);row.append(button,popup);
    });
  }});
  await page.locator('[data-cv-menu-scope="chat"] .cv-menu-toggle').click();
  await page.locator('[data-cv-menu-scope="chat"] button[aria-label="Chat actions"]').click();
  await expect.poll(() => page.locator('#native-row-menu').evaluate(el=>el.matches(':popover-open'))).toBe(true);
  await page.locator('#native-row-menu').getByText('Original rename').click();
  await expect.poll(() => page.locator('#native-row-menu').evaluate(el=>el.matches(':popover-open'))).toBe(false);
});
