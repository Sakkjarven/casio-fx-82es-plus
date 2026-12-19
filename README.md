# Casio fx-82ES PLUS — web edition

**English** · [Русский](README.ru.md)

[![CI](https://github.com/Sakkjarven/casio-fx-82es-plus/actions/workflows/ci.yml/badge.svg)](https://github.com/Sakkjarven/casio-fx-82es-plus/actions/workflows/ci.yml)
[![Deploy](https://github.com/Sakkjarven/casio-fx-82es-plus/actions/workflows/pages.yml/badge.svg)](https://github.com/Sakkjarven/casio-fx-82es-plus/actions/workflows/pages.yml)
[![Release](https://img.shields.io/github/v/release/Sakkjarven/casio-fx-82es-plus)](https://github.com/Sakkjarven/casio-fx-82es-plus/releases)

A fan-made Casio fx-82ES PLUS in the browser: a faithful shell, live clickable keys, and an exact math engine underneath. No frameworks, no dependencies, works offline.

**Live demo:** https://sakkjarven.github.io/casio-fx-82es-plus/

[![The calculator in the photo skin](assets/screenshot-photo.webp)](https://sakkjarven.github.io/casio-fx-82es-plus/)

## Features

- **Exact fractions** on `BigInt`: `1/2 + 1/3 = 5/6`, mixed numbers, any nesting.
- **Exact surds and π**: `√12 = 2√3`, `1/(√3−1) = (1+√3)/2`; anything else falls back to 10 significant digits.
- **2D Natural Display**: stacked fractions, powers, roots and logarithms with a cursor that walks every slot; `▲`/`▼` jump vertically between numerator and denominator, base and exponent, and root slots.
- **Calculator-native functions**: DEG/RAD/GRAD, sin/cos/tan and inverses, hyperbolic, log/ln/log₂, factorial, %, nPr/nCr, memory, Ans, variables A–F/X/Y, S⇔D, ENG.
- **History panel**: a compact tool rail beside the calculator opens the history list; click any entry to bring it back to the display, or clear just the history.
- **Field guide**: examples, feature overview and tips live in a separate dialog instead of cluttering the screen.
- **Scrollable results**: long fractions and surd sums shrink to a readable floor and then scroll inside the result window instead of being clipped.
- **Two skins**: Photo (realistic shell) and Minimal (graphite CSS case modelled on the original fx-82ES PLUS).
- **PWA / offline**: installable, service-worker cache, plus a single-file build at `dist/fx-82es-plus.html`.
- **Bilingual UI**: English by default, Russian in the MODE/SETUP dialog.

## Run locally

Open `index.html` directly, or serve the folder (needed for the service worker and PWA install):

```bash
npm run serve
# http://localhost:8080/
```

There are no runtime dependencies. Node.js 20+ is only needed for the `serve`/`test`/`build` scripts.

## Keyboard

| Key | Action |
| --- | --- |
| `0-9`, `+ - * /`, `( )`, `^` | input |
| `Enter` | `=` |
| `Backspace` | DEL |
| `Esc` | AC (or close a dialog) |
| `←` / `→` | move the cursor horizontally |
| `↑` / `↓` | move between slots of a fraction, power, root or log |
| `F1` | open the field guide |
| `r` | √ |
| `f` | fraction |
| `p` | π |
| `s`, `c`, `t` | sin, cos, tan |
| `!`, `%` | factorial, percent |

## Tests and build

```bash
npm test        # 95 engine checks + 54 editor checks
npm run build   # writes the self-contained dist/fx-82es-plus.html
```

The build inlines CSS, scripts and images into a single HTML file and verifies that no external references are left.

## Project layout

```
index.html            app shell, tool rail, guide/history/setup dialogs
css/style.css         photo and minimal skins
js/engine.js          exact arithmetic (fractions, surds, functions)
js/natural.js         Natural Display document model
js/keypad.js          physical key layout and keyboard mapping
js/i18n.js            English / Russian strings
js/app.js             UI wiring and calculator state
js/pwa.js             install prompt and service worker registration
sw.js                 offline cache
tools/                zero-dependency serve/build/test scripts
.github/workflows/    CI and GitHub Pages deployment
```

## Deployment

`main` is the stable branch. Pushes to `main` run tests and deploy the static site to GitHub Pages via `.github/workflows/pages.yml`. No build step is required for the hosted site: the workflow publishes the repository root as-is. If Pages is not enabled yet, the workflow turns it on (`enablement: true`).

`dev` is the development branch: CI runs on every push and pull request, and the Pages workflow can be run manually on `dev` for a preview. Releases are tagged (`vX.Y.Z`) and published on the [Releases](https://github.com/Sakkjarven/casio-fx-82es-plus/releases) page.

## Limitations

COMP mode only. There is no STAT/TABLE, Pol/Rec or DMS (°′″). This is not a firmware emulator, so some fine details of the original may differ.

## License and disclaimer

Code is MIT licensed (see `LICENSE`). This project is not affiliated with, endorsed by, or sponsored by Casio; "Casio" and "fx-82ES PLUS" are trademarks of Casio Computer Co., Ltd. The shell image is a de-branded derivative used for illustrative fan purposes; rights belong to their respective owners and it will be replaced on request. See `NOTICE.md` for details.
