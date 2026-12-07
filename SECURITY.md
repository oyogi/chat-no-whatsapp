# Security

## Supported versions

Security fixes target the current **0.5.x** development line. Version **0.5.0** is a private development release; Mozilla signing and public distribution remain separate steps. Users should also keep Firefox up to date.

## Report a vulnerability

Do not publish passwords, session cookies, access tokens, private conversations or a working exploit against another person's account in an issue or screenshot.

While this repository is private, report security concerns to the maintainer through your existing private communication channel. If GitHub private vulnerability reporting is enabled for this repository, use its **Security → Report a vulnerability** action. A public release must provide an accessible private reporting channel before users are directed to it; no public security email is configured in this source tree.

Include:

- The affected extension and Firefox versions.
- A minimal reproduction using invented content.
- The security impact and relevant file or function, if known.
- Whether the issue requires a specific setting, page state or another extension.

There is no stated response-time guarantee or bug bounty program.

## Security scope

ChatNoWhatsapp runs only on `https://chatgpt.com/*` and stores local appearance preferences. It must not add remote code, transmit page data, access credentials, weaken CSP or expand permissions without an explicitly reviewed feature and updated disclosures.

Decorative avatar assignments and native timestamp lookups stay in page memory. They must not create a persistent conversation log or imply that a fictional picture identifies a real contact. Embedded page data must be decoded inertly, with no execution or network requests. Only original available times may be displayed; missing values must stay hidden. Attachment and voice/video shortcuts may invoke only available native site actions.

The visual disguise is not a confidentiality mechanism. It does not hide the actual URL, browser history, network traffic or the service processing a message. ChatGPT account security and service-side issues belong to the relevant provider, rather than this extension.
