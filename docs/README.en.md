<div align="center">

# ChatNoWhatsapp

**A Firefox theme that gives ChatGPT the look of WhatsApp Web.**

![Firefox 140+](https://img.shields.io/badge/Firefox-140%2B-ff7139?logo=firefoxbrowser&logoColor=white)
[![Checks](https://github.com/oyogi/chat-no-whatsapp/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/oyogi/chat-no-whatsapp/actions/workflows/ci.yml)

[Install](#installation) · [Light theme](screenshots/demo-light.png) · [Dark theme](screenshots/demo-dark.png) · [Privacy](../PRIVACY.md#english) · [Português](../README.md)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="screenshots/demo-dark.png">
  <img src="screenshots/demo-light.png" width="820" alt="Fictional conversation with chat bubbles, a sidebar of chats and the ChatGPT editor.">
</picture>

</div>

The extension changes how `chatgpt.com` looks and keeps ChatGPT’s own editor,
attachments and menus. It never connects to WhatsApp. Press
<kbd>Alt</kbd> + <kbd>Shift</kbd> + <kbd>W</kbd> to switch between the theme and the original layout.

## Installation

1. Download the [source ZIP](https://github.com/oyogi/chat-no-whatsapp/archive/refs/heads/main.zip) and extract it.
2. In **Firefox Desktop 140 or later**, open `about:debugging#/runtime/this-firefox`.
3. Choose **Load Temporary Add-on…** and select `extension/manifest.json` in the extracted folder.
4. Open or reload [chatgpt.com](https://chatgpt.com/).

The installation ends when Firefox restarts. Mozilla has yet to sign the package.
Review the [artwork rights](../THIRD_PARTY_NOTICES.md) before any public distribution.

## Usage

- Use the toolbar button to choose light, dark or system colours and set the assistant’s name.
- Search the sidebar for chats the site has already loaded. Press <kbd>Esc</kbd> to close the search.
- Open the [message menu](screenshots/message-menu-dark.png) or write [across several lines](screenshots/composer-multiline-dark.png) in the original editor.

Message times come from local page metadata or the message menu. Missing times
stay hidden. The extension follows Firefox’s language setting and supports
Brazilian Portuguese and English.

## Development

With Node.js 22+ and Python 3.10+, run these commands from the project root.

```bash
npm ci
npm run check
npm run build
```

The build writes `.zip` and `.xpi` packages to `dist/`.
The [browser tests](TESTING.md) use fictional conversations.

## Privacy and license

The extension stores preferences in Firefox. It makes no network requests,
reads no tokens and collects no telemetry. See the [privacy policy](../PRIVACY.md#english).

The [original code is MIT licensed](../LICENSE). [Third-party artwork](../THIRD_PARTY_NOTICES.md)
has separate terms. This project is independent of OpenAI, Meta and WhatsApp.

[Accessibility](../ACCESSIBILITY.md) · [Contributing](../CONTRIBUTING.md) · [Report a bug](https://github.com/oyogi/chat-no-whatsapp/issues/new?template=bug.yml) · [Security](../SECURITY.md) · [Changelog](../CHANGELOG.md)
