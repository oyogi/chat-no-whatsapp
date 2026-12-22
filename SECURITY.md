# Security

## Supported versions

Fixes go into the latest version. Keep Firefox up to date too.

## Report a vulnerability

Do not publish passwords, session cookies, access tokens, private conversations or a working exploit against another person's account in an issue or screenshot.

Use **Report a vulnerability** in the [Security tab](https://github.com/oyogi/chat-no-whatsapp/security). If the button is missing, open an issue that only asks for a private contact.

Include:

- The affected extension and Firefox versions.
- A minimal reproduction using invented content.
- The security impact and relevant file or function, if known.
- Whether the issue requires a specific setting, page state or another extension.

There is no stated response-time guarantee or bug bounty program.

## Security scope

ChatNoWhatsapp runs only on `https://chatgpt.com/*` and stores local appearance preferences. It must not add remote code, make network requests, read session credentials or cookies, transmit page data, weaken CSP or expand permissions.

Decorative avatar assignments, processing indicators, locally observed unread activity and native timestamp lookups stay in page memory. They must not create a persistent conversation log or imply that a fictional picture identifies a real contact. Embedded page data must be decoded inertly, with no execution. Timestamps must be read locally from the DOM, bounded inert metadata or the original native message menu; no history or session endpoints. Message-element metadata lookup must be bounded, match the exact message ID and avoid getters and global stores. Only original available times may be displayed; missing values must stay hidden. Typing indicators require native activity signals. Unread counts must come from native metadata or processing completion actually observed while the conversation is unseen; an explicit native zero takes precedence. Initial loading, title/date changes and transient spinner remounts must not create unread activity. Attachment and voice/video shortcuts may invoke only available native site actions.

Native icon copies must contain only allowed SVG geometry, without event handlers, foreign objects or external resources. Keep the original target controls and their popup behavior intact.

The visual disguise is not a confidentiality mechanism. It does not hide the actual URL, browser history, network traffic or the service processing a message. ChatGPT account security and service-side issues belong to the relevant provider, rather than this extension.
