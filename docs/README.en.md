# ChatNoWhatsapp

A Firefox extension that gives **chatgpt.com** the appearance of the supplied WhatsApp Web reference: a dark theme, conversation sidebar, message bubbles and a compact composer. Navigation and sending still use real ChatGPT conversations and actions.

[Português](../README.md) · [Privacy](../PRIVACY.md) · [AMO publication](AMO.md)

**Version 0.4.0.** Source is in the private [oyogi/chat-no-whatsapp](https://github.com/oyogi/chat-no-whatsapp) repository. Locally generated packages are unsigned. Public distribution still requires live-session testing and a review of the name and third-party asset rights.

## Preview

![Dark theme with an invented conversation](screenshots/demo-dark.png)

This screenshot uses a synthetic test page. See the [light theme](screenshots/demo-light.png) and [validation results](VERIFICATION.md). It is not an authenticated ChatGPT session.

## Features

- Dark appearance by default, with light and system alternatives.
- Responsive sidebar following the reference proportions, with functional shortcuts and filters based on available categories.
- Locally bundled WhatsApp wallpaper and favicon from the supplied references.
- **WhatsApp** sidebar heading, message bubbles and a compact composer.
- 16 original decorative pictures generated for the project, with matching conversation-list and header images.
- Conversation and message times with their source identified.
- A 24-symbol emoji picker, native attachment clip and conditional voice/video shortcuts.
- English and Portuguese interface.
- Configurable assistant name.
- Local filtering of conversations already loaded in the sidebar.
- Automatic **WhatsApp** tab title and matching favicon while the theme is enabled.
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

The popup retains the **ChatNoWhatsapp** product name and offers four preferences:

| Preference | New-installation default |
| --- | --- |
| Theme enabled | On. |
| Color scheme | Dark; light and system are also available. |
| Assistant name | **Assistant** or **Assistente**, according to language. |
| Additional native controls | Hidden; can be shown. |

The tab title and favicon automatically follow theme activation. There is no separate disguise, custom-title or density setting. Disabling the theme restores the original presentation and tab identity. Updates retain compatible saved preferences. The global enable setting applies across open ChatGPT tabs. You can change the keyboard shortcut through `about:addons` → gear menu → **Manage Extension Shortcuts**.

Sidebar search filters conversations, projects and tasks the website has already loaded. Category buttons reflect actual navigation items, and shortcuts use real actions available on the page. The extension does not query the full server history. Show native controls or disable the theme when a ChatGPT feature does not fit the layout.

The disguise is visual: the URL, account and underlying service remain ChatGPT. It does not add WhatsApp's security properties or change how ChatGPT processes messages.

### Pictures, times and composing

The pictures are decorative: a locally bundled atlas contains eight fictional people, two pets and six nature/object images generated with AI for this project. Each conversation receives a stable picture that also appears in its header. The extension does not import contact photos or download images during use.

When ChatGPT exposes a timestamp in semantic elements or attributes, the extension uses that value. Otherwise, it displays the local time when the item first appeared in the session and keeps that time fixed. Tooltips and accessible descriptions identify the source: a session-observed time does not necessarily represent the actual sending or last-update time. This information stays in page memory only.

The emoji picker inserts symbols into the native editor, preserving the caret and undo behavior. The clip invokes ChatGPT's own attachment control. Voice/video shortcuts appear only when a matching native action exists on the page; they do not add WhatsApp calls.

## Privacy

ChatNoWhatsapp only requests `storage` and content-script access to `https://chatgpt.com/*`. Preferences stay in local browser storage. The extension has no server, analytics, ads or remotely loaded code, and does not export conversations or credentials. Conversation identifiers and times are not written to persistent storage. Graphics load from the extension package without contacting WhatsApp during use. ChatGPT continues making its own normal requests. See the bilingual [privacy policy](../PRIVACY.md).

## Development

Recommended tools: Node.js 22+, npm and Python 3.10+.

With access to the private repository, clone the sources and run:

```bash
git clone https://github.com/oyogi/chat-no-whatsapp.git
cd chat-no-whatsapp
npm ci
npm run check
npm run build
```

You can also extract the source ZIP and run the npm commands inside that directory.

| Command | Purpose |
| --- | --- |
| `npm test` | Local configuration, contract and static security tests. |
| `npm run lint` | Mozilla `web-ext` package validation. |
| `npm run check` | Local tests and validation. |
| `npm run test:browser` | Synthetic-fixture tests in Playwright Chromium and Firefox. |
| `npm run build` | Deterministic Python packaging. |
| `npm run package:source` | ZIP of Git-tracked source files for review. |
| `npm start` | Temporary Firefox installation through `web-ext run`. |

Install test browsers with `npx playwright install chromium firefox` before running browser tests. Build output is `dist/chat-no-whatsapp-0.4.0.zip` and `dist/chat-no-whatsapp-0.4.0.xpi`; both are unsigned. `npm run package:source` creates `dist/chat-no-whatsapp-source-0.4.0.zip` from Git-tracked files. The source ZIP is for review and development, not installation.

## Validation

ChatGPT does not provide a stable public DOM contract for themes. This extension prefers semantic selectors and keeps native elements, but website changes can still require maintenance.

The supplied references include ChatGPT Work's home page and an open conversation, as well as WhatsApp Web. The theme adapts bubbles and assistant responses to that conversation structure and removes the native sidebar wrappers' 340px constraint. Version 0.4.0 refines bubble typography, tails and times, and recognizes Work's streaming activity area while preserving native progress controls. Layout measurements use CSS pixels; account for browser zoom, operating-system scaling and viewport size when comparing screenshots.

Automated tests use synthetic fixtures; no private snapshots, messages or tokens are committed. Passing fixture tests or replaying local snapshots does not prove compatibility with every live authenticated state or the production React integration. Follow the [manual test matrix](TESTING.md) before release, including streaming, Work activities, emojis, attachments and native menus. See [VERIFICATION.md](VERIFICATION.md) for the checks actually completed.

If a layout breaks, disable the theme and reload. Reports should include versions and reproducible steps, with private data removed from screenshots. Read [CONTRIBUTING.md](../CONTRIBUTING.md) and [SECURITY.md](../SECURITY.md) before contributing or reporting a vulnerability.

## License and affiliation

Original project code is licensed under [MIT](../LICENSE), copyright 2026 Yogi. The WhatsApp wallpaper and favicon are third-party assets excluded from that license; see [THIRD_PARTY_NOTICES.md](../THIRD_PARTY_NOTICES.md) for provenance and known terms. Private reference HTML is not distributed.

ChatNoWhatsapp is independent and is not affiliated with, sponsored by or endorsed by OpenAI, WhatsApp or Meta. An asset's public URL does not establish permission to redistribute it. Before public distribution or AMO submission, resolve asset and branding rights under the [official brand guidelines](https://www.meta.com/brand/resources/whatsapp/whatsapp-brand/) and the [publication guide](AMO.md).
