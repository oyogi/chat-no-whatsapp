# Changelog

Notable changes are recorded here. Versions follow [Semantic Versioning](https://semver.org/).

## 0.1.0 — 2026-12-06

Initial implementation; Mozilla signing and publication are separate steps.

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
