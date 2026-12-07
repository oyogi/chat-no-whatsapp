# ChatNoWhatsapp

A Firefox extension that gives **chatgpt.com** the appearance of WhatsApp Web while keeping ChatGPT's conversations, editor and native actions.

[Português](../README.md) · [Repository](https://github.com/oyogi/chat-no-whatsapp)

**0.6.0 · Firefox Desktop 140+ · packages remain unsigned**

![Preview with a fictional conversation](screenshots/demo-dark.png)

The preview uses a test page. [Light theme](screenshots/demo-light.png) · [Validation](VERIFICATION.md).

## Try it in Firefox

1. Download and extract the source, or use the extension ZIP.
2. Open `about:debugging#/runtime/this-firefox`.
3. Choose **Load Temporary Add-on** and select `extension/manifest.json` or the ZIP.
4. Open or reload [chatgpt.com](https://chatgpt.com/) and use the extension's toolbar button to adjust its appearance.

Temporary installation ends when Firefox restarts. Permanent installation requires Mozilla signing; see [Publication](AMO.md).

**Coming from 0.4 or earlier?** Disable or remove the old version before installing the current release. Since 0.5, the identifier is `chat-no-whatsapp@oyogi`; preferences from the previous identity do not migrate automatically. Version 0.6 keeps the same ID as 0.5.

## Features

- Sidebar search, category filters, local pictures and group-style avatars for projects.
- Message bubbles, available original times and a “typing…” indicator during native processing.
- Compact editor, emoji and attachments; native actions with their icons and menus, plus voice/video when available.
- Dark, light and system themes; English and Portuguese interface.
- WhatsApp tab title and favicon while the theme is enabled.
- Configurable assistant name and native controls. **Alt + Shift + W** toggles the theme.

Search only filters items already loaded by the site. The service and URL remain ChatGPT. Website changes may require extension updates.

## Development

Inside the project directory:

```bash
npm ci
npm run check
npm run build
```

The build creates `dist/chat-no-whatsapp-0.6.0.zip` and `.xpi`, both unsigned. Environment setup, commands, Conventional Commits and tests: [CONTRIBUTING.md](../CONTRIBUTING.md).

## Privacy and license

Local preferences, bundled images, and no telemetry or conversation transmission by the extension. Access is limited to `chatgpt.com` and the `storage` permission. [Privacy policy](../PRIVACY.md).

Original code is licensed under [MIT](../LICENSE). Wallpaper, favicon and other third-party resources are covered by the [source and license notices](../THIRD_PARTY_NOTICES.md). The project is independent and has no affiliation with OpenAI, WhatsApp or Meta.

[AMO preparation](AMO.md) · [Manual tests](TESTING.md) · [Security](../SECURITY.md)
