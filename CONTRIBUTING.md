# Contributing

Thanks for helping maintain ChatNoWhatsapp. The intended GitHub repository is private, so contributors will need access once it is created. Public support must be configured separately before a public AMO release.

## Development workflow

1. Create a focused branch from `main`.
2. Run `npm ci` with Node.js 22+ and npm. Python 3.10+ is used for packaging.
3. Make the change, keeping Firefox Desktop 140+ support and both English and Portuguese UI strings.
4. Run `npm run check`. For DOM, theme or interaction changes, also run `npm run test:browser` and the relevant cases in [docs/TESTING.md](docs/TESTING.md).
5. Run `npm run build` and inspect the installable package before changing release files.
6. Open a pull request explaining the problem, the resulting behavior and what was actually tested. Call out any live-browser tests that remain pending.

Install the browser test binaries with `npx playwright install chromium firefox`. Tests use synthetic fixtures; live ChatGPT remains a separate acceptance check.

## Commit messages

Use [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/):

```text
feat(theme): support compact message density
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
- Use dark appearance for new-install defaults while respecting saved user preferences. Maintain the independent icon and original wallpaper artwork.

## Private inputs and visual assets

Never commit exported site HTML, real conversations, names from a sidebar, cookies, access tokens, account identifiers or browser profiles. Reduce bugs to synthetic fixtures and use invented text in screenshots. Create original assets; do not copy WhatsApp or OpenAI logos, proprietary code or decorative artwork.

## Release changes

Update the version consistently, document user-facing changes in [CHANGELOG.md](CHANGELOG.md), and follow [docs/AMO.md](docs/AMO.md). A clean test or lint run is not Mozilla approval. Never describe an unsigned package as permanently installable in Firefox Release.

Contributions are provided under the project's [MIT license](LICENSE).
