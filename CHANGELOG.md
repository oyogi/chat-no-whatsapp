# Changelog

Notable changes are recorded here. Versions follow [Semantic Versioning](https://semver.org/).

## Unreleased

- Ignore getters on the fallback wrapper when looking up message times.

## 1.0.1 — 2026-12-07

- Restore the WhatsApp sidebar text and keep the tab title as ChatGPT.
- Support native primary-pointer Radix triggers, keyboard fallback and browser command popovers. Resolve chat actions against the active conversation row.
- Read original clock labels from the message's own local menu props or lazily mounted native menu, including nested localized labels. Missing clocks remain hidden; no history API or session access.
- Add regression coverage for isolated message clocks and both native chat-menu variants.

## 1.0.0 — 2026-12-07

### Fixed

- Contain rich DIL and Markdown tables within their message bubbles, with independent horizontal scrolling at narrow widths.
- Recover original clocks from local metadata and native menus without history or session API requests; retain confirmed clocks in memory when returning to a conversation.

### Changed

- Use the project's original green icon as the favicon and identify the tab as ChatGPT · ChatNoWhatsapp.
- Remove the official wordmark and favicon, retaining the requested interface vectors and wallpaper.
- Update the no-network security contract, privacy documentation and publication checklist. Redistribution rights for third-party artwork remain unresolved.

## 0.7.4 — 2026-12-07

### Fixed

- Open native Radix message menus directly from bubble chevrons; retain the compatible fallback where no native dropdown exists. Invoke native chat-menu triggers through their actual keyboard semantics.
- Recover original times from the message's own native menu or its associated message metadata. Clock-only labels remain clock-only, without fabricated dates.
- Restore opaque native sidebar popover backgrounds and ensure long drafts scroll only inside the editor. Keep send and attachment wrappers clear of clipping.
- Wait for a valid conversation/editor on first activation while retaining the theme during subsequent SPA transitions.

### Changed

- Compact the popup to settings and reset/error controls, preserving existing preferences and the extension ID.
- Replace the extension icon with an original white sixfold knot inside a solid green chat bubble.

## 0.7.3 — 2026-12-07

### Fixed

- Preserve the active theme and sidebar when a conversation's main surface is temporarily removed, hidden, replaced, or restored from the SPA cache. Detect route-only navigation and repair missing theme markers independently of page mutation events.
- Suppress the duplicate native unread marker when the extension already displays a green badge, including unlabeled purple dots and explicit native unread decorations.
- Add regression coverage for overlapping conversation surfaces, delayed remounts, route-only authentication navigation, and recycled unread indicators.

## 0.7.2 — 2026-12-07

### Fixed

- Kept the theme mounted during ChatGPT SPA conversation switches, including intervals when the editor or entire main surface disappears. Unsupported/login routes still restore the native page.
- Added bounded, authenticated, same-origin read-only lookup for original per-message timestamps when the DOM lacks them. Supports current flat/paginated history and the legacy mapping; never generates guessed times.
- Replaced the toolbar and popup icon with an original scalable green chat bubble and six-ribbon AI motif.

### Privacy and validation

- Original timestamps and IDs stay in page memory. The extension may use an ephemeral ChatGPT session token only for the same-origin history lookup; no third-party requests or additional permissions.
- Added regression coverage for per-chat history times, mismatched identities and SPA remounts. See [docs/VERIFICATION.md](docs/VERIFICATION.md). No live authenticated-session or signed-install acceptance is claimed.

## 0.7.1 — 2026-12-07

### Fixed

- Kept the emoji picker open during internal focus changes, so clicking any emoji inserts it at the native editor's caret and preserves undo.
- Updated open shortcut menus when native labels or availability change, preserving the focused item and native popup focus. Copy actions return keyboard focus to their message chevron.
- Matched hydrated message times to their original author and an unambiguous identity. Local props take priority over broader ancestor records; ambiguous candidates stay without a timestamp.
- Used original thread IDs for task avatars, so same-title tasks remain distinct and renaming a task preserves its picture. Recycled row IDs and links refresh without waiting for an unrelated page change.

### Validation

- Added regressions for these cases, including non-first emoji clicks and shared message IDs in the packaged Firefox extension. Results and limits are recorded in [docs/VERIFICATION.md](docs/VERIFICATION.md).

## 0.7.0 — 2026-12-07

Development release; packages remain unsigned and no AMO submission is claimed.

### Fixed

- Kept the theme active while a recognized conversation remounts. Attribute-only editor readiness, replacement of the page body, missing theme markers and removed extension controls now recover without replacing native drafts or handlers. Explicit disable and authentication routes still restore the native page.
- Kept native `/local/` Work conversations themed during navigation.
- Kept message menus open when a delayed focus-scroll event arrives without moving their anchor; actual scrolling that moves the anchor still closes the menu.
- Reconnected the emoji picker when ChatGPT replaces its editor inside the same form, preserving the new editor's caret and undo behavior.
- Preserved clicks on later message-menu items when focus moves inside the menu, resolved native action replacements while a menu is open, and preserved the surfaces of native popups inside composer or message controls.

### Changed

- Used static, semibold “typing…” text driven by native processing signals. Scheduled-task clocks now sit on the avatar, clear of dates and hover menus.
- Added unread badges from native indicators or completed processing observed in the current page session while the conversation is unseen. Native zero counts clear local activity; brief spinner remounts, navigation away from a global Stop signal, initial loading, title changes and date updates do not manufacture unread activity.
- Added decorative sidebar preview checks and calendar-aware original dates: today's time, yesterday, recent weekday or full date. Missing original timestamps remain hidden.
- Added per-message chevron menus that invoke the correct original user or assistant actions. Unlabelled native controls remain accessible in their original action bar.
- Hid the separate pin-on-hover control when the original conversation menu remains available. Refined send-button clearance, green highlights, the header divider and the native scroll-to-latest control without replacing their handlers.
- Extended original Work message-time lookup while keeping exact identity matching, bounded local reads and no network requests.

### Validation scope

- Added focused regressions for lifecycle recovery, native/local activity state, calendar changes, message-action association, editor remounts, popup preservation and control geometry. Final release results belong in [docs/VERIFICATION.md](docs/VERIFICATION.md).
- Browser fixtures, inert snapshot replays and the isolated packaged-Firefox probe do not establish compatibility with a live authenticated ChatGPT account. No additional permissions, telemetry or persistent conversation history were introduced.

## 0.6.0 — 2026-12-06

Development release; packages remain unsigned and no AMO submission is claimed.

### Changed

- Matched the sidebar wordmark, search surface and filter typography to the reference; centered the visible rail SVGs and removed the dark composer-footer gradient.
- Preserved native action icons in shortcut menus, with semantic fallbacks instead of a generic chat symbol. Included project-section options and kept native popups and dialogs usable with their original styling.
- Added a three-dot “typing…” indicator driven by native processing or generation signals, with the selected conversation reflected in the header. Native scheduled-task icons sit below the timestamp and clear of hover actions; no unread counts are invented.
- Gave project rows overlapping photo/group avatars while retaining their native navigation handlers.
- Extended original message-time lookup to bounded metadata attached to the exact message element. Reads avoid getters, global stores and network requests; missing times remain hidden.
- Restored tracked attributes before releasing detached native nodes, so recycled controls retain their original baseline when the theme is disabled.
- Kept the extension ID `chat-no-whatsapp@oyogi` and the existing preference format. The repository remains public and GitHub recognizes the canonical MIT license; documented third-party artwork exclusions still apply.

### Validation scope

- Focused regressions cover geometry, processing transitions, native project controls, icon copying and restoration. Final release evidence belongs in [docs/VERIFICATION.md](docs/VERIFICATION.md).
- Synthetic tests and inert snapshot replays remain separate from live authenticated-session acceptance. No extra permissions, persistent conversation history or data transmission were added.

## 0.5.0 — 2026-12-06

Development release with public source; packages remain unsigned and no AMO submission is claimed.

### Changed

- Restored the standard MIT license text for GitHub detection; third-party exclusions remain in the README and THIRD_PARTY_NOTICES.md.
- Changed the Firefox extension ID to `chat-no-whatsapp@oyogi` as requested. Firefox treats it as a separate add-on; existing installations must be disabled or removed, and preferences do not migrate automatically.
- Added an original two-bubble extension icon, with transparent PNGs at 16, 32, 48, 96 and 128 pixels and a matching popup image. The themed page keeps its WhatsApp favicon.
- Replaced first-display fallback times with original native metadata. Conversation dates may come from inert React Router data already embedded in the page; missing message times stay hidden.
- Assigned decorative avatars without repeating available pictures across conversations, keeping the selected conversation and header consistent.
- The header uses the selected conversation's title and picture by default; a custom contact name still takes precedence.
- Added separate app and conversation menus that invoke existing native actions, plus search within already loaded conversation messages.
- Simplified both READMEs and moved development details to the contributor guide.

### Privacy and compatibility

- Native metadata lookup and avatar associations remain in memory only, with no page-data transmission, additional network calls or persistent history.
- The new extension identity does not update the older `chatveil@oyogi` installation in place.
- Synthetic tests and local snapshot replays remain separate from live authenticated-session acceptance.

## 0.4.0 — 2026-12-06

Private development release; packages remain unsigned and no AMO submission is claimed.

### Added

- A bundled original 4×4 photo atlas with 16 decorative avatars: eight fictional adults, two pets and six nature/object pictures. Conversation-list and header images match, with stable assignment per conversation.
- Conversation and message times from semantic page metadata where available, otherwise a fixed local first-display time for the session. Tooltips and accessible descriptions identify the source; no identifiers, history or dates are persisted.
- A 24-symbol emoji picker using the native editor while preserving caret and undo behavior.
- A clip icon for the native attachment control and voice/video shortcuts shown only when corresponding native actions exist.

### Changed

- Refined bubble typography, tails and time placement for a closer visual match.
- Recognized Work's streaming activity container following `data-chatgpt-agent-turn-start`, while preserving native progress controls and actions.
- Updated bilingual documentation and privacy disclosures for decorative images and transient timestamps.

### Validation scope

- Generated avatars are original project assets, not a collection of third-party contact photos; all images load from the extension package.
- Synthetic tests and local snapshot replays do not establish live authenticated-session or production React compatibility.
- Existing third-party wallpaper/favicon rights, branding review and Mozilla signing requirements remain unresolved publication steps.

## 0.3.0 — 2026-12-06

Private development release; packages remain unsigned and no AMO submission is claimed.

### Changed

- Adapted message styling to the supplied ChatGPT Work conversation markup, including user bubbles and assistant-response containers.
- Removed the native sidebar wrappers' fixed 340px constraint and applied the supplied reference's responsive proportions, accounting for browser zoom when comparing screenshots.
- Applied the **WhatsApp** sidebar heading, tab title and favicon automatically while the theme is enabled; the extension popup retains the **ChatNoWhatsapp** product name.
- Simplified preferences to activation, color scheme, assistant name and native controls. Removed density and separate tab-disguise/custom-title settings.
- Bundled the referenced WhatsApp wallpaper and favicon locally, with third-party notices and explicit exclusion from the project's MIT license.
- Updated installation and source instructions for the private [oyogi/chat-no-whatsapp](https://github.com/oyogi/chat-no-whatsapp) repository.
- Updated GitHub Actions checkout to a pinned release that initializes SHA-256 repositories correctly.

### Publication status

- Public distribution requires resolving third-party asset redistribution rights and branding, as well as completing live authenticated-session checks.
- The supplied conversation HTML informed the adapter; automated tests still use synthetic fixtures and do not establish production-session compatibility.

## 0.2.0 — 2026-12-06

Prepared for testing and submission; packages remain unsigned.

### Changed

- Renamed the product from ChatVeil to **ChatNoWhatsapp**, with the intended private repository `oyogi/chat-no-whatsapp`.
- Redesigned the appearance around neutral dark colors, a wider sidebar, a functional navigation rail and more compact message/composer spacing.
- Made dark appearance the default for new installations while preserving saved preferences during upgrades.
- Updated package names, Portuguese/English documentation and AMO submission material.

### Added

- Original doodle wallpaper and independent visual assets.
- Sidebar category filters tied to real navigation content, alongside local title search.
- Working shortcuts for actions available in the site; native controls and dropdowns remain accessible.

### Compatibility

- Existing extension identity and preferences remain compatible with 0.1.0.
- Synthetic browser testing remains separate from acceptance in an authenticated ChatGPT session.
- Mozilla signing, AMO publication and creation of the intended GitHub repository remain separate from the local build.

## 0.1.0 — 2026-12-06

Initial implementation under the name ChatVeil; Mozilla signing and publication are separate steps.

### Added

- Messenger-inspired presentation for chatgpt.com, preserving the native page elements.
- System, light and dark color schemes, configurable density and assistant name.
- English and Portuguese interface.
- Filtering of conversations already loaded in the sidebar.
- Optional neutral tab title and original icon.
- Popup controls and the global `Alt+Shift+W` theme toggle.
- Local-only preferences with a no-data-transmission declaration.
- Automated validation, synthetic browser fixtures and deterministic packaging.
- MIT license, privacy policy, contributor guidance and AMO release documentation.

### Known limitations

- ChatGPT DOM changes may require updates.
- Filtering does not search server-side history.
- Synthetic fixture coverage does not replace live authenticated-session testing.
- Locally built packages are unsigned and temporary installation ends on browser restart.
- Android compatibility is not claimed.
