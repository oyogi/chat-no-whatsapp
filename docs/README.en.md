# ChatNoWhatsapp

A Firefox extension that gives **chatgpt.com** the appearance of WhatsApp Web while keeping ChatGPT's conversations, editor and native actions.

[Português](../README.md)

![Preview with a fictional conversation](screenshots/demo-dark.png)

## Installation

Requires **Firefox Desktop 140 or later**.

1. On GitHub, choose **Code → Download ZIP** and extract the archive.
2. Open `about:debugging#/runtime/this-firefox`.
3. Choose **Load Temporary Add-on** and select `extension/manifest.json` in the extracted directory.
4. Open or reload `chatgpt.com`.

Installation ends when Firefox restarts. The package is not yet signed by Mozilla.

## Usage

Use ChatGPT as usual. The theme includes sidebar search and filters, pictures, message bubbles, emoji and a “typing…” indicator. Times use original metadata embedded in the page or a read-only request to ChatGPT's own conversation history; unavailable times remain hidden. Search filters items already loaded by the site.

Use the extension's toolbar button to choose a dark, light or system theme and set the assistant's name. **Alt + Shift + W** toggles the appearance. The interface is available in English and Portuguese.

## Development

With Node.js 22+ and Python 3.10+, run inside the project directory:

```bash
npm ci
npm run check
npm run build
```

The build creates `.zip` and `.xpi` packages in `dist/`.

## Privacy and license

Local preferences and no telemetry or third-party transmission. Timestamp lookups only contact ChatGPT itself; see the [privacy policy](../PRIVACY.md).

Original code is licensed under [MIT](../LICENSE); third-party resources are covered by the [license notices](../THIRD_PARTY_NOTICES.md). This independent project has no affiliation with OpenAI, WhatsApp or Meta.
