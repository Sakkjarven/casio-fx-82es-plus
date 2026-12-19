# Changelog

All notable changes to this project are documented here. Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versioning follows [SemVer](https://semver.org/).

## [1.1.0] — 2026-12-19

### Changed

- Complete UI redesign: warm technical-paper layout, masthead and compact tool rail; the sidebar and its hints moved into a separate Field guide dialog.
- Minimal skin rebuilt to resemble the real fx-82ES PLUS: graphite case, purple SHIFT/ALPHA/MODE/ON and REPLAY pad, grey function keys, dark numeric keys, orange DEL/AC.
- Long results now shrink to a readable floor and scroll inside the result window (thin scrollbar, horizontal wheel support) instead of clipping.
- `▲`/`▼` move the cursor vertically between template slots instead of browsing history or scrolling.
- English and Russian copy updated for the new dialogs and controls.

### Added

- Field guide dialog with examples, features and tips (button in the tool rail, `F1`, closes with `Esc`).
- History dialog with rendered expressions, count badge, click-to-restore and clear-history-only action.
- Setup button in the tool rail alongside the existing MODE key.
- 8 editor tests for vertical cursor movement (54 editor checks total).
- Sticky dialog headers/footers and responsive tool rail.

## [1.0.0] — 2026-12-19

Initial release.

### Added

- Exact BigInt fraction arithmetic, including reduction and mixed numbers.
- Exact surds and multiples of π, with denominator rationalization.
- 2D Natural Display editor: fractions, powers, roots, logs, cursor across slots.
- Scientific functions, memory, variables, history, DEG/RAD/GRAD, S⇔D, ENG.
- Photo and Minimal skins.
- English UI (default) and Russian localization.
- PWA/offline support and a single-file build: `dist/fx-82es-plus.html`.
- Tests: 95 engine checks and 46 editor checks.
- GitHub Actions CI and GitHub Pages deployment.
