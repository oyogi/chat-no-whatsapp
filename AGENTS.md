# AGENTS.md

A Firefox extension, in plain JavaScript without a compilation step, that restyles
`chatgpt.com`. [CONTRIBUTING.md](CONTRIBUTING.md) has the full rules: read its
implementation boundaries before you change `extension/`.

## Map

| Path | Contents |
| --- | --- |
| `extension/content.js` | Theme, sidebar, messages and composer on the page |
| `extension/metadata.js` | Native message times, read locally |
| `extension/icons.js` | Safe copies of native icon geometry |
| `extension/shared.js`, `background.js`, `popup/` | Preferences, shortcut and settings |
| `extension/theme.css` | Appearance, light and dark |
| `extension/_locales/` | English and Brazilian Portuguese |
| `tests/` | Unit tests (`*.test.cjs`) and Playwright tests (`*.spec.cjs`) on synthetic pages |

## Commands

| Command | When |
| --- | --- |
| `npm ci` | Set up, with Node.js 22+ |
| `npm run check` | Every change: unit tests and Mozilla's lint |
| `npm run test:browser` | DOM, theme or interaction changes, after `npx playwright install chromium firefox` |
| `npm run build` | Package changes, with Python 3.10+ |

## Rules

- No network requests, telemetry, remote code or new permissions. Tests enforce this.
- Never read tokens, cookies or page storage, and never invoke page getters or functions.
- Keep ChatGPT's own editor, handlers and menus working, and every change reversible.
- Show only real data: no invented contacts, times or unread counts.
- Use invented text in fixtures and screenshots, never real conversations or page HTML.
- Change both languages in `_locales` together.
- Keep the Gecko ID and the saved preferences compatible.
- Third-party artwork needs an entry in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
- Commits follow [Conventional Commits](https://www.conventionalcommits.org). Changes that
  users notice go into [CHANGELOG.md](CHANGELOG.md).
