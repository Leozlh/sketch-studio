# Contributing to Sketch Studio

Thank you for your interest in contributing to **Sketch Studio**! Bug fixes, geometry or perspective improvements, new drawing lessons, and accessibility enhancements are all welcome.

## Development Setup

No build tools or `npm install` are required. Serve the repository root over local HTTP so Web Workers run off the main thread:

```bash
python3 -m http.server 8000 --bind 127.0.0.1
```

Then open [http://127.0.0.1:8000/](http://127.0.0.1:8000/). You should also verify offline `file://` behavior by opening `index.html` directly in a browser when touching loading, storage, or export paths.

## Running Tests

Before opening a pull request, make sure syntax checks and the full Node test suite pass:

```bash
for f in *.js; do node --check "$f"; done
node --test tests/*.js
```

## Guidelines

- **Zero external frontend dependencies**: keep all runtime code pure vanilla HTML/CSS/JS so the project works identically on GitHub Pages and offline via `file://`.
- **Single clock & deterministic rendering**: strokes and procedural wobble must remain deterministic for any given step and camera so scrubbing, pausing, and high-resolution exports always match.
- **Asset hygiene**: keep image assets lightweight (WebP) and ensure every referenced local file passes the integrity test in `tests/session.js`.
- **Clear licensing**: only contribute original code or assets with explicit permission for open-source distribution.
