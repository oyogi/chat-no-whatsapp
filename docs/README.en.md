# ChatNoWhatsapp

A Firefox extension that gives **chatgpt.com** a layout inspired by WhatsApp Web: neutral dark colors, a wide conversation sidebar, message bubbles and a compact composer. Navigation uses real ChatGPT conversations and actions.

[Português](../README.md) · [Privacy](../PRIVACY.md) · [AMO publication](AMO.md)

**Version 0.2.0.** Locally generated packages are unsigned. Test the extension against a live ChatGPT session before publishing. AMO acceptance is not guaranteed.

## Preview

![Dark theme with an invented conversation](screenshots/demo-dark.png)

This screenshot uses a synthetic test page. See the [light theme](screenshots/demo-light.png) and [validation results](VERIFICATION.md). It is not an authenticated ChatGPT session.

## Features

- Dark appearance by default, with light and system alternatives.
- Wide sidebar, functional navigation rail and filters based on available categories.
- Original doodle wallpaper, message bubbles and a compact composer.
- English and Portuguese interface.
- Configurable assistant name and comfortable or compact density.
- Local filtering of conversations already loaded in the sidebar.
- Optional tab disguise with the title **Conversations** and an original icon.
- Immediate theme toggle in the popup, plus **Alt + Shift + W**.
- An option to show additional native ChatGPT controls.

ChatNoWhatsapp styles ChatGPT's existing DOM. ChatGPT retains its own editor, messages, menus and sending behavior, with native controls and dropdowns kept usable. There is no WhatsApp integration or use of undocumented ChatGPT APIs.

## Try it in Firefox

Requires **Firefox Desktop 140+**. Android compatibility is not claimed.

1. Download and extract the source or build the distribution package.
2. Open `about:debugging#/runtime/this-firefox` in Firefox.
3. Choose **Load Temporary Add-on** and select `extension/manifest.json`, or select the distribution ZIP.
4. Open or reload [chatgpt.com](https://chatgpt.com/).
5. Open the extension's toolbar popup to change preferences.

Temporary installation ends when Firefox restarts. A locally built `.xpi` remains unsigned; normal permanent installation in Firefox Release requires Mozilla signing. See [AMO.md](AMO.md).

## Settings and limits

New installations start enabled, with dark colors, comfortable density, the name **Assistant**, hidden additional native controls and tab disguise off. Updates preserve saved preferences. The global enable setting applies across open ChatGPT tabs. You can change the keyboard shortcut through `about:addons` → gear menu → **Manage Extension Shortcuts**.

Sidebar search filters conversations, projects and tasks the website has already loaded. Category buttons reflect actual navigation items, and shortcuts use real actions available on the page. The extension does not query the full server history. Show native controls or disable the theme when a ChatGPT feature does not fit the layout.

The disguise is visual: the URL, account and underlying service remain ChatGPT. It does not add WhatsApp's security properties or change how ChatGPT processes messages.

## Privacy

ChatNoWhatsapp only requests `storage` and content-script access to `https://chatgpt.com/*`. Preferences stay in local browser storage. The extension has no server, analytics, ads or remotely loaded code, and does not export conversations or credentials. ChatGPT continues making its own normal requests. See the bilingual [privacy policy](../PRIVACY.md).

## Development

Recommended tools: Node.js 22+, npm and Python 3.10+.

Extract the source ZIP and run these commands inside the project directory:

```bash
npm ci
npm run check
npm run build
```

The intended private repository is `oyogi/chat-no-whatsapp`; its creation is still pending. Development and packaging work from the local sources.

| Command | Purpose |
| --- | --- |
| `npm test` | Local configuration, contract and static security tests. |
| `npm run lint` | Mozilla `web-ext` package validation. |
| `npm run check` | Local tests and validation. |
| `npm run test:browser` | Synthetic-fixture tests in Playwright Chromium and Firefox. |
| `npm run build` | Deterministic Python packaging. |
| `npm run package:source` | ZIP of Git-tracked source files for review. |
| `npm start` | Temporary Firefox installation through `web-ext run`. |

Install test browsers with `npx playwright install chromium firefox` before running browser tests. Build output is `dist/chat-no-whatsapp-0.2.0.zip` and `dist/chat-no-whatsapp-0.2.0.xpi`; both are unsigned. `npm run package:source` creates `dist/chat-no-whatsapp-source-0.2.0.zip` from Git-tracked files. The source ZIP is for review and development, not installation.

## Validation

ChatGPT does not provide a stable public DOM contract for themes. This extension prefers semantic selectors and keeps native elements, but website changes can still require maintenance.

The supplied ChatGPT HTML covers the Work home page. A WhatsApp reference with an open conversation guides the visual design. Automated tests use synthetic fixtures; no private snapshots, messages or tokens are committed. Passing fixture tests does not prove compatibility with every live authenticated state. Follow the [manual test matrix](TESTING.md) before release, including streaming, attachments and native menus.

If a layout breaks, disable the theme and reload. Reports should include versions and reproducible steps, with private data removed from screenshots. Read [CONTRIBUTING.md](../CONTRIBUTING.md) and [SECURITY.md](../SECURITY.md) before contributing or reporting a vulnerability.

## License and affiliation

[MIT](../LICENSE), copyright 2026 Yogi. ChatNoWhatsapp is independent and is not affiliated with, sponsored by or endorsed by OpenAI, WhatsApp or Meta. Third-party trademarks belong to their owners. Reference HTML and platform-owned assets are not distributed.
