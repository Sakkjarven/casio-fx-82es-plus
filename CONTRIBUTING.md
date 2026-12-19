# Contributing

Thanks for your interest! This is a small vanilla project — please keep it that way.

## Before you start

- Node.js 20+.
- No frameworks and no runtime dependencies. Stick to plain HTML, CSS and JavaScript.
- For larger changes or new features, open an issue first so we can agree on scope.

## Run and test

Open `index.html`, or serve the folder:

```bash
npm run serve
```

Before sending a PR:

```bash
npm test        # engine + editor checks
npm run build   # single-file build, if you touched build/PWA code
```

## Pull requests

- Keep each PR focused and describe what it changes and why.
- Match the existing style; don't commit `node_modules/` or generated build output.
- Add or update tests when behavior changes.
- By contributing, you agree that your code is released under the MIT License.

Bug reports and feature ideas are welcome via the issue templates.
