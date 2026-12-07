// SPDX-License-Identifier: MIT
// Inert, independently authored hydration data; no saved page or account access.
const { test, expect } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');

const extension = path.resolve(__dirname, '../extension');
const manifest = JSON.parse(fs.readFileSync(path.join(extension, 'manifest.json'), 'utf8'));
const localized = JSON.parse(fs.readFileSync(path.join(extension, '_locales/en/messages.json'), 'utf8'));
const fixture = fs.readFileSync(path.join(__dirname, 'fixtures/classic-chat.html'), 'utf8');
const originalCreated = '2026-11-02T09:14:00.000Z';
const originalSent = '2026-11-02T09:15:12.000Z';

function syntheticHydration(records) {
  const pool = [['P', 1]];
  const primitiveReferences = new Map();
  function encode(value) {
    if (value === null) return -5;
    if (typeof value !== 'object' && primitiveReferences.has(value)) return primitiveReferences.get(value);
    const index = pool.length;
    pool.push(null);
    if (Array.isArray(value)) pool[index] = value.map(encode);
    else if (typeof value === 'object') {
      const object = {};
      for (const [key, child] of Object.entries(value)) object[`_${encode(key)}`] = encode(child);
      pool[index] = object;
    } else {
      pool[index] = value;
      primitiveReferences.set(value, index);
    }
    return index;
  }
  const initial = JSON.stringify(pool);
  encode({ conversations: records });
  const frames = [`${initial}\n`, `P0:${JSON.stringify(pool.slice(1))}\n`];
  return frames.map(frame => `window.__reactRouterContext.streamController.enqueue(${JSON.stringify(frame)});`);
}

test('original hydration times attach only to exact chats, and late exact message metadata supplies its send time', async ({ page }) => {
  const errors = [];
  const requests = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', async route => {
    const request = route.request();
    requests.push(request.url());
    const url = new URL(request.url());
    if (url.origin !== 'https://chatgpt.com') return route.abort();
    if (request.resourceType() === 'document') return route.fulfill({ status: 200, contentType: 'text/html', body: fixture });
    const name = path.basename(url.pathname);
    if (['wallpaper.svg', 'whatsapp-tab.webp', 'chat-avatars.png'].includes(name)) {
      return route.fulfill({ status: 200, path: path.join(extension, 'assets', name), contentType: name.endsWith('.svg') ? 'image/svg+xml' : name.endsWith('.webp') ? 'image/webp' : 'image/png' });
    }
    return route.abort();
  });
  await page.addInitScript(({ messages }) => {
    const listeners = [];
    const values = { chatveilSettings: { enabled: true, colorScheme: 'light', nativeControls: false, contactName: 'Assistant' } };
    const set = async update => {
      for (const [key, value] of Object.entries(update)) {
        const oldValue = values[key];
        values[key] = value;
        for (const listener of listeners) listener({ [key]: { oldValue, newValue: value } }, 'local');
      }
    };
    window.browser = {
      i18n: { getMessage: key => messages[key]?.message || '' },
      runtime: { getURL: name => `https://chatgpt.com/__local_extension/${name}` },
      storage: {
        local: { get: async key => ({ [key]: values[key] }), set },
        onChanged: { addListener: listener => listeners.push(listener) },
      },
    };
    window.__metadataTest = {
      setEnabled: enabled => set({ chatveilSettings: { ...values.chatveilSettings, enabled } }),
      stored: () => values,
    };
  }, { messages: localized });
  await page.goto('https://chatgpt.com/c/weekend', { waitUntil: 'domcontentloaded' });

  const ids = ['weekend', 'algorithms', 'recipes', ...Array.from({ length: 11 }, (_, index) => `synthetic-${index + 4}`)];
  const records = ids.map((id, index) => ({
    id,
    title: `Synthetic conversation ${index + 1}`,
    create_time: originalCreated,
    update_time: new Date(Date.UTC(2026, 11, 6, 18, index)).toISOString(),
    mapping: null,
    current_node: null,
  }));
  const hydration = syntheticHydration(records);
  await page.evaluate(({ rows, hydrationScripts }) => {
    const list = document.querySelector('#history ol');
    for (const record of rows.slice(3)) {
      const row = document.createElement('li');
      row.setAttribute('data-sidebar-item', '');
      const link = document.createElement('a');
      link.href = `/c/${record.id}`;
      link.textContent = record.title;
      link.title = record.title;
      row.append(link);
      list.append(row);
    }
    document.querySelector('[data-message-author-role="user"]').setAttribute('data-message-id', 'pending-user-message');
    document.querySelector('[data-message-author-role="assistant"]').setAttribute('data-message-id', 'late-assistant-message');
    window.__originalHydration = hydrationScripts.map(text => {
      const node = document.createElement('script');
      // The browser must not run these calls. The extension parses the literal.
      node.type = 'application/x-chatno-test-data';
      node.textContent = text;
      document.body.append(node);
      return { node, text };
    });
    window.__originalEditor = document.querySelector('#prompt-textarea');
    window.__originalMessages = [...document.querySelectorAll('[data-message-author-role]')];
  }, { rows: records, hydrationScripts: hydration });
  await page.addStyleTag({ path: path.join(extension, 'theme.css') });
  for (const script of manifest.content_scripts[0].js) await page.addScriptTag({ path: path.join(extension, script) });
  await expect(page.locator('.cv-chat-header')).toHaveCount(1);
  await expect(page.locator('.cv-row-time')).toHaveCount(14);
  for (const record of records) {
    const time = page.locator(`li:has(a[href="/c/${record.id}"]) > .cv-row-time`);
    await expect(time).toHaveAttribute('datetime', record.update_time);
    await expect(time).toHaveAttribute('data-cv-time-source', 'native');
  }
  await expect(page.locator('.cv-message-time[datetime]')).toHaveCount(0);
  await expect(page.locator('.cv-message-time:visible')).toHaveCount(0);
  expect(await page.evaluate(() => typeof window.__reactRouterContext)).toBe('undefined');
  expect(await page.evaluate(() => window.__originalHydration.every(({ node, text }) => node.isConnected && node.textContent === text))).toBe(true);

  await page.evaluate(({ sent, created }) => {
    const metadata = document.createElement('script');
    metadata.type = 'application/json';
    metadata.textContent = JSON.stringify({ mapping: {
      exact: { message: { id: 'late-assistant-message', author: { role: 'assistant' }, create_time: sent, update_time: '2026-12-06T19:00:00.000Z' } },
      unrelated: { message: { id: 'pending-user-message-extra', author: { role: 'user' }, create_time: created } },
    } });
    document.body.append(metadata);
  }, { sent: originalSent, created: originalCreated });
  const messageTime = page.locator('[data-message-id="late-assistant-message"] > .cv-message-meta > .cv-message-time');
  await expect(messageTime).toHaveAttribute('datetime', originalSent);
  await expect(messageTime).toBeVisible();
  await expect(page.locator('.cv-message-time[datetime]')).toHaveCount(1);
  await expect(page.locator('[data-message-id="pending-user-message"] .cv-message-time')).toBeHidden();

  const headSent = '2026-11-02T09:15:30.000Z';
  const correctedHeadSent = '2026-11-02T09:15:05.000Z';
  await page.evaluate(sent => {
    const metadata = document.createElement('script');
    metadata.id = 'synthetic-head-message-metadata';
    metadata.type = 'application/json';
    metadata.textContent = JSON.stringify({ message: {
      id: 'late-assistant-message', author: { role: 'assistant' }, create_time: sent,
    } });
    document.head.append(metadata);
  }, headSent);
  await expect(messageTime).toHaveAttribute('datetime', headSent);
  await expect(messageTime).toHaveAttribute('data-cv-time-source', 'native');
  await expect(messageTime).toBeVisible();
  await expect(page.locator('.cv-message-time[datetime]')).toHaveCount(1);
  const sameLength = await page.evaluate(({ before, after }) => {
    const text = document.getElementById('synthetic-head-message-metadata').firstChild;
    const originalLength = text.nodeValue.length;
    // Changing only characterData must schedule a metadata refresh itself.
    text.nodeValue = text.nodeValue.replace(before, after);
    return text.nodeValue.length === originalLength;
  }, { before: headSent, after: correctedHeadSent });
  expect(sameLength).toBe(true);
  // The newer correction intentionally predates the stale body value.
  await expect(messageTime).toHaveAttribute('datetime', correctedHeadSent);
  await expect(page.locator('[data-message-id="pending-user-message"] .cv-message-time')).toBeHidden();

  await page.evaluate(() => window.__metadataTest.setEnabled(false));
  await expect(page.locator('.cv-row-time, .cv-message-meta, .cv-row-avatar')).toHaveCount(0);
  expect(await page.evaluate(() => window.__originalEditor === window.fixture.editor && window.__originalEditor.isConnected &&
    window.__originalMessages.every(node => node.isConnected && !node.hasAttribute('data-cv-message')) &&
    window.__originalHydration.every(({ node, text }) => node.isConnected && node.textContent === text))).toBe(true);
  const stored = await page.evaluate(() => window.__metadataTest.stored());
  expect(Object.keys(stored)).toEqual(['chatveilSettings']);
  expect(Object.keys(stored.chatveilSettings).sort()).toEqual(['colorScheme', 'contactName', 'enabled', 'nativeControls']);
  expect(requests.every(url => url.startsWith('https://chatgpt.com/'))).toBe(true);
  expect(requests.some(url => /\/backend-api\/|\/api\//.test(url))).toBe(false);
  expect(errors).toEqual([]);
});
