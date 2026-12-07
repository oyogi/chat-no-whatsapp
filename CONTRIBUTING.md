# Contributing

Thanks for helping maintain ChatNoWhatsapp. The source is available in the public [GitHub repository](https://github.com/oyogi/chat-no-whatsapp). Public support must be configured separately before a public AMO release.

## Development workflow

1. Create a focused branch from `main`.
2. Run `npm ci` with Node.js 22+ and npm. Python 3.10+ is used for packaging.
3. Make the change, keeping Firefox Desktop 140+ support and both English and Portuguese UI strings.
4. Run `npm run check`. For DOM, theme or interaction changes, also run `npm run test:browser` and the relevant cases in [docs/TESTING.md](docs/TESTING.md).
5. Run `npm run build` and inspect the installable package before changing release files.
6. Open a pull request explaining the problem, the resulting behavior and what was actually tested. Call out any live-browser tests that remain pending.

Install the browser test binaries with `npx playwright install chromium firefox`. Tests use synthetic fixtures; live ChatGPT remains a separate acceptance check.

With repository access, start with:

```bash
git clone https://github.com/oyogi/chat-no-whatsapp.git
cd chat-no-whatsapp
npm ci
npm run check
npm run build
```

| Command | Purpose |
| --- | --- |
| `npm test` | Unit, configuration and static source checks. |
| `npm run lint` | Mozilla `web-ext` validation. |
| `npm run check` | Local tests and lint. |
| `npm run test:browser` | Synthetic fixtures in Playwright Chromium and Firefox. |
| `npm run build` | Deterministic ZIP/XPI packaging with Python. |
| `npm run package:source` | Archive Git-tracked sources for review; run from a Git checkout. |
| `npm start` | Run a temporary Firefox installation through `web-ext`. |

Package filenames in `dist/` follow the manifest version. ZIP and XPI contain the same unsigned extension. The separate source ZIP is for review and development, not installation. The build does not minify code or regenerate graphics.

## Commit messages

Use [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/):

```text
feat(theme): support native Work message bubbles
fix(content): restore the latest page title when disabling the theme
test(browser): cover streaming message updates
docs(amo): clarify temporary installation
chore(deps): update development dependencies
```

Use an imperative subject that describes the change. Keep unrelated work in separate commits. Add `!` or a `BREAKING CHANGE:` footer when a change intentionally breaks the public contract.

## Implementation boundaries

- Preserve ChatGPT's native editor, messages and event handling. Avoid replacing React-owned trees or fabricating message-send events.
- Prefer semantic selectors to generated class names. Keep mutations reversible and observers bounded.
- Do not request broad permissions, collect telemetry, load remote code, add undocumented API calls or weaken the website's security policies.
- Keep distributed code readable and self-contained. New dependencies need a concrete benefit and a license review.
- Add regression coverage for meaningful behavioral fixes. Do not add tests that merely repeat implementation details.
- Keep keyboard operation, visible focus, reduced-motion preferences and readable light/dark contrast intact.
- Keep sidebar categories and shortcuts tied to actual ChatGPT content and actions. Do not add invented contacts, timestamps, calls or unread activity to imitate another service.
- Copy only allowed SVG geometry for native action icons; keep their original handlers and popups. Read message metadata through exact IDs and bounded local access, without getters or global-store scans.
- Use dark appearance for new-install defaults while respecting compatible saved preferences. Keep bundled appearance assets and their third-party notices consistent.

## Private inputs and visual assets

Never commit private platform exports, raw reference HTML, real conversations, names from a sidebar, cookies, access tokens, account identifiers or browser profiles. Reduce bugs to synthetic fixtures and use invented text in screenshots.

Only include third-party appearance assets that are explicitly identified in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md), with their source, provenance and applicable terms or unresolved redistribution rights recorded. Keep those assets outside the scope of the project's MIT license. This is not permission to copy arbitrary platform artwork, source code or exports. A public asset URL alone does not establish a license. Public distribution requires resolving the asset and branding rights described in [docs/AMO.md](docs/AMO.md).

The extension's original generated icon master is `docs/artwork/extension-icon-master.png`. The packaged transparent PNGs at 16, 32, 48, 96 and 128 pixels are resized exports of that master. Its design is separate from the WhatsApp favicon used on the themed page. The existing photo atlas is also an original generated project asset; keep reference contacts and private photos out of the repository.

## Release changes

Update the version consistently, document user-facing changes in [CHANGELOG.md](CHANGELOG.md), and follow [docs/AMO.md](docs/AMO.md). A clean test or lint run is not Mozilla approval. Never describe an unsigned package as permanently installable in Firefox Release.

Version 0.5.0 introduced the Gecko ID `chat-no-whatsapp@oyogi`, which 0.6.0 keeps. Firefox treats it as a separate add-on from the earlier `chatveil@oyogi` identity, so installations from 0.4 or earlier must be disabled/removed and preferences configured again. Keep the current ID stable for subsequent releases; no cross-ID preference migration is implemented.

Original code contributions are provided under the project's [MIT license](LICENSE). Documented third-party assets retain their own rights and license exclusions.
