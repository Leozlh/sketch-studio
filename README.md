<div align="center">

# Sketch Studio · 素描结构动画工坊

**Zero-Dependency Interactive Sketching Workbench for 3D Block-In, Two-Point Perspective & Seated Studio Shading**

[![Live Demo](https://img.shields.io/badge/Live%20Demo-Launch%20in%20Browser-215f4c?style=for-the-badge)](https://leozlh.github.io/sketch-studio/)

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![CI](https://github.com/Leozlh/sketch-studio/actions/workflows/ci.yml/badge.svg)](https://github.com/Leozlh/sketch-studio/actions/workflows/ci.yml)
[![Zero-Dep Frontend](https://img.shields.io/badge/Frontend-Zero--Dependency%20Vanilla%20JS-215f4c.svg)](index.html)
[![Offline Ready](https://img.shields.io/badge/Offline-Double--Click%20HTML-775437.svg)](index.html)

[🚀 Live Demo](https://leozlh.github.io/sketch-studio/) · [English](README.md) · [简体中文](README_zh.md) · [Offline Releases](https://github.com/Leozlh/sketch-studio/releases) · [Contributing](CONTRIBUTING.md)

> **Zero-Install Interactive Studio:** Launch the **[Live Demo in your browser](https://leozlh.github.io/sketch-studio/)** (desktop & mobile), or download the single-file **[Sketch-Studio-Standalone.html](https://github.com/Leozlh/sketch-studio/releases)** / offline ZIP and double-click to run with no account, backend, or build step.

<img src="https://leozlh.github.io/sketch-studio/docs/assets/demo-studio.webp" alt="Sketch Studio interactive animated demo: 3D block-in, plaster monochrome mode, seated classroom shading, and live two-point perspective" width="960" />

</div>

---

## Why Sketch Studio?

Traditional drawing tutorials split spatial understanding across two disconnected media: **fast time-lapse videos** that rush past construction landmarks, and **static step-by-step diagrams** that cannot show how perspective ellipses, vanishing points, or shadows react when the viewpoint changes.

**Sketch Studio** unifies real-time 3D geometry, procedural graphite rendering, and step-gated playback in a single zero-dependency browser workspace:

| Capability | Details |
| :--- | :--- |
| **Six Interactive Lessons (Chinese UI)** | From organic 3D block-in (`青椒`, `人脸`) to geometric still life (`几何静物`), seated classroom shading (`柱锥穿插`), two-point intersections (`方柱穿插`), and circle-in-perspective cutting (`割圆法`) |
| **Live 3D-to-2D Bridge & Plaster Mode** | Rotate sculpted 3D solids, pull apart overlapping primitive spheres/cylinders, toggle **monochrome matte plaster (`黑白石膏`)** to study pure tonal planes, and inspect paired 3D/2D milestones side-by-side (`画法对照`) |
| **Camera-Coupled Perspective Engine** | Drag the sheet or sliders (`yaw`, `eye height`, `distance`) to recompute vanishing points, tangent cuts, projected ellipse major axes vs. bounding diagonals, and cast shadows in real time |
| **Seated Studio Mode & Web Worker Shading** | Full-seat classroom observation pauses, sighting hand with thumb-span measurement, grip switching (overhand vs. detail), and 6 seekable tonal hatching phases offloaded to a Web Worker |
| **Practice-First Playback & Drafting Tools** | Pause-every-step (`每步停笔`), repeat-current-step (`重看本步`), 3 pacing presets (`2:30` / `10:00` / full study), rule-of-thirds & crosshair proportion grid (`G`), pinch & wheel zoom/pan, layer toggles, and local progress persistence |
| **Point Placement** | Press `P` on the sheet to copy reference landmarks, reconstruct a perspective square or transfer a point from the pepper's plan view to its 3D cross section. Drag or use the arrows to adjust, then press Enter to check. |
| **High-Res Exports & Shareable Deep Links** | Export 2× high-resolution PNGs, editable vector SVGs with procedural paper tooth, and camera-preserving chapter URLs (`#lesson=cone-cross&step=10&dist=12`) |

---

## Interactive Curriculum

Click any lesson below to jump straight into that view in the live workbench:

| Lesson | Focus | Try This |
| :--- | :--- | :--- |
| [**青椒 · Bell Pepper**](https://leozlh.github.io/sketch-studio/#lesson=pepper&step=7) | Additive and subtractive construction | Choose **减法 · 削外形** to carve a block. Move the section, enable **共面四点**, then press **平视截面** to align the eye with that plane. |
| [**人脸 · Head & Features**](https://leozlh.github.io/sketch-studio/#lesson=face&step=12) | Cranial sphere, jaw block, and facial planes | Compare the 12-stage 3D sculpture against the 2D loomis-style block-in |
| [**几何静物 · Geometric Still Life**](https://leozlh.github.io/sketch-studio/#lesson=still-life&step=14) | Multi-solid proportion & tangent points | Open the rotatable **3D 模型** dialog and inspect ground alignment |
| [**柱锥穿插 · Cylinder-Cone Studio**](https://leozlh.github.io/sketch-studio/#lesson=cone-cross&step=10&dist=12) | Sighting, tilted ellipses & 6-stage shading | At step 10, move `dist` from `23` to `12` to watch the major axis tilt; steps 18–23 isolate tonal passes |
| [**方柱穿插 · Two-Point Intersections**](https://leozlh.github.io/sketch-studio/#lesson=geo-combo&step=5) | Two-point convergence & piercing planes | Drag the drawing sheet to verify parallel edges converging to `VP1` / `VP2` |
| [**割圆法 · Inscribed Perspective Circle**](https://leozlh.github.io/sketch-studio/#lesson=cut-circle&step=5) | Circular center projection and foreshortening | Change viewing distance in step 2 to compare the projected circle center with the ellipse center. Use **平视柱顶** in step 5 to see the upper ellipse collapse to a line. |

---

## Visual Tour

### 1. Paired 3D Block-In & 2D Drawing Studies

Organic subjects (`青椒` and `人脸`) pair progressive 3D solid sculpting with independent 2D drafting lessons so learners understand *why* outer contours turn where they do instead of copying outlines mechanically.

<p align="center">
  <img src="https://leozlh.github.io/sketch-studio/docs/assets/comparison-3d-2d.png" alt="3D block-in to 2D drawing side-by-side comparison for bell pepper and human head" width="900" />
</p>

### 2. Real-Time Perspective, Ellipse Proof & Two-Point Construction

Perspective lessons recalculate every construction line, tangent contact point, and projected principal axis live from the active 3D camera, highlighting the difference between bounding-box diagonals and true ellipse major axes.

<p align="center">
  <img src="https://leozlh.github.io/sketch-studio/docs/assets/perspective-ellipse.png" alt="Projected ellipse major axis proof and two-point perspective construction" width="900" />
</p>

---

## Quick Start

### Option A: Open Online (Recommended)

Visit **[https://leozlh.github.io/sketch-studio/](https://leozlh.github.io/sketch-studio/)** directly on desktop or mobile.

### Option B: Run Locally Over HTTP (Enables Background Web Worker)

```bash
git clone https://github.com/Leozlh/sketch-studio.git
cd sketch-studio
python3 -m http.server 8000 --bind 127.0.0.1
```

Then open [http://127.0.0.1:8000/](http://127.0.0.1:8000/). Over HTTP, browsers run cylinder-cone hatching and plaster lighting in [`study-worker.js`](study-worker.js) off the main thread.

### Option C: Single-File Standalone HTML or Offline ZIP

Download **`Sketch-Studio-Standalone.html`** (one self-contained HTML file with all scripts, styles, and WebP assets inlined) or `Sketch-Studio-Offline.zip` from [Releases](https://github.com/Leozlh/sketch-studio/releases) and open it directly in any browser. You can also build it locally via `node scripts/build-standalone.js`.

---

## Controls & Exports

In the portrait and four geometry lessons, select **定位分解** or press **L** with the paper focused. Step through the current construction, zoom out with 看整体, or use 自己试 to place the next point without the underdrawing. Press Enter to check it. The red dashed segment leads back to a guide and the green segment follows that guide to the target. 修正 keeps the original point for another attempt. The construction uses a separate camera and leaves playback paused.

Try [the cone and cylinder](index.html#lesson=cone-cross&step=16) to follow two intersection loops through a horizontal slice. In [the 3D portrait](index.html#lesson=face&step=12&probe=eyes&projection=perspective&pitch=0.32), compare three equal-height samples while tilting the model. Select 平视截面 to put the camera at section height. The separate 2D portrait uses measurements from its own drawing.

With the crosshair grid active, tap a point on the drawing to pause and measure its position from the left and top as percentages of the full sheet. Focus the paper and use Shift with the arrow keys to adjust the mark or Home to center it. The mark stays on the sheet through zooming and panning. It is excluded from exports.

- **Playback**: `Space` Play / Pause · `←` / `→` Previous / Next step · `R` Replay · `F` Paper-only focus mode · `G` Cycle proportion grid (`Off` / `Thirds` / `Crosshair`)
- **Zoom & Pan**: Pinch or use `Ctrl/⌘ + wheel` to zoom around the pointer. Tap 拖动平移 to switch from panning to rotation while zoomed. Arrow keys follow the active tool on a focused canvas. Use `+` / `-` / `0` to zoom in, zoom out or reset.
- **Mobile**: Defaults to full-width paper view; tap `+` to zoom, drag to pan, tap the percentage readout to reset
- **Exports**:
  - 2D studies: **2× resolution PNG** and **vector SVG** (with embedded procedural paper texture)
  - 3D solid studies: **1120 × 700 PNG** and raster-embedded SVG

---

## Testing & Architecture

Requires Node.js with the built-in test runner (`node --test`, Node 20+):

```bash
# Syntax check all scripts
for f in *.js scripts/*.js; do node --check "$f"; done

# Run full verification suite (12 tests covering 6,800+ geometric/camera cases)
node --test tests/*.js

# Build single-file standalone offline HTML
node scripts/build-standalone.js

# Optional: run headless Chromium E2E suite (requires Playwright)
node scripts/e2e.js
```

| Module | Responsibility |
| :--- | :--- |
| [`sketch-engine.js`](sketch-engine.js) | Deterministic graphite wobble, cold-pressed paper tooth, layered dry-frame caching & SVG export |
| [`perspective-engine.js`](perspective-engine.js) | Two-point camera projection, vanishing points, visibility & convex hulls |
| [`still-life.js`](still-life.js) · [`model-view.js`](model-view.js) | Exact 3D geometric solids, projected ellipse axis solver & software z-buffer rasterizer |
| [`hatching.js`](hatching.js) · [`sighting.js`](sighting.js) · [`classroom.js`](classroom.js) | Directional tonal hatching, thumb-span sighting poses & seated studio hand choreography |
| [`sphere-studies.js`](sphere-studies.js) · [`study-comparison.js`](study-comparison.js) | Progressive 3D organic sculpting (`pepper`, `face`) and 3D↔2D milestone pairing |
| [`pepper-carving.js`](pepper-carving.js) | Supporting planes, live horizontal mesh sections, coplanar landmarks and 2D negative-space exercises |
| [`face-section.js`](face-section.js) | Live mesh cuts, plan view, visibility and camera leveling for three portrait heights |
| [`placement.js`](placement.js) · [`placement-lessons.js`](placement-lessons.js) · [`placement-view.js`](placement-view.js) | Paper coordinates, chapter-specific diagrams, local camera and guided point corrections |
| [`practice.js`](practice.js) | Reference crops, projection drills and point feedback. Each four-point round reports the mean first-attempt distance as a percentage of sheet width. Closing the dialog clears attempts. |
| [`playback.js`](playback.js) · [`study-session.js`](study-session.js) · [`study-renderer.js`](study-renderer.js) | Unified chapter clock, pacing presets, `localStorage`/hash state & Web Worker orchestration |

---

## License & Assets Notice

- **Source Code**: All HTML, CSS, JavaScript, and [`pencil.svg`](pencil.svg) are released under the [MIT License](LICENSE).
- **Classroom Reference Images**: The five WebP images under `assets/` (`studio.webp`, `grip.webp`, `overhand.webp`, `measure.webp`, `right-hand.webp`) are included solely for the seated classroom demonstration view and are not covered by an additional third-party redistribution grant; please replace them with explicitly licensed imagery if you redistribute commercially.
