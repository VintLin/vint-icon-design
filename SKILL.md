---
name: vint-icon
description: Design, render, verify, and export icons using a Figma-faithful universal layer-tree template—covering (1) Apple-spec 1024×1024 App Icons built from arbitrary nested nodes (fills[], inside/center/outside strokes[], INNER_SHADOW, DROP_SHADOW, LAYER_BLUR, BACKGROUND_BLUR, NOISE) with exact Apple Continuous Squircle masking, Light/Dark/Magenta QA contact sheets, Apple Icon Composer .icon bundles, and multi-platform PNG/ICO/ICNS/Tauri/Web/iOS/Android export, and (2) custom 24×24 functional UI icons & layered badges. Use when designing an app icon, replicating Figma layer styling in code, auditing icon quality, or packaging multi-platform icon bundles. Do not use for technical diagrams/charts (use vint-draw) or generic utility buttons already covered by Lucide/SF Symbols.
---

Design and render icons using a **Figma-faithful universal layer-tree model** (`schemaVersion: "2.0"`)—with zero hardcoded color presets and zero default shadows/strokes—backed by exact Apple Continuous Squircle geometry, contour-accurate effect rendering (`scripts/render-icon.mjs`), Light/Dark/Magenta visual QA (`scripts/qa-sheet.mjs`), validation (`scripts/verify-icon.mjs`), and multi-platform export (`scripts/export-icons.mjs`).

## Core invariants

1. **Figma 1:1 node tree, zero hardcoded presets**: Start from [`templates/app-icon.template.json`](templates/app-icon.template.json) or [`templates/ui-icon.template.json`](templates/ui-icon.template.json). Every node carries `fills[]`, `strokes[]`, and `effects[]` (all defaulting to empty `[]`). Derive colors and materials from the product's brand.
2. **Zero-default-effects & anti-cheapness discipline**: Read [`references/effect-discipline.md`](references/effect-discipline.md) before adding any effect. Never default to heavy black drop shadows, chunky white outline strokes, or cliché filler shapes; use feathered `INNER_SHADOW` for edge curvature and dedicated `LAYER_BLUR` nodes for soft ambient halos.
3. **Exact Apple Continuous Squircle (`1024×1024`)**: App Icon masters default to full-bleed `1024×1024` RGBA with Apple's continuous superellipse mask (`78px` / `7.62%` 45° diagonal inset, straight tangent at `324px`, `n ≈ 4.4`).
4. **Mandatory contact-sheet QA**: Inspect every rendered App Icon on **Light (`#FFFFFF`), Dark (`#050505`), Magenta (`#FF00FF` alpha check), and `64 / 32 / 16px` scale** via `scripts/qa-sheet.mjs`.

## Track selection

- **Track A — App Icons & Multi-Platform Bundles (Primary)**: macOS / Windows / Tauri / Web / iOS / Android app icons & Apple Icon Composer `.icon` packages → follow **Workflow A**.
- **Track B — Custom Functional / UI Icons (`24×24`)**: Reuse Lucide/Phosphor/SF Symbols + `icon-manifest.json` for standard utility buttons; use **Workflow B** for custom domain symbols or layered semantic file badges.

---

## Workflow A: App Icons (Silhouette Gate → Figma Layer Tree → Render → 3-Question QA → Export)

### A1. Pass Gate 1 (Silhouette-First & Anti-Clipart) and author `.icon.json`
Read [`references/apple-icon-spec.md`](references/apple-icon-spec.md), [`references/layer-effects-spec.md`](references/layer-effects-spec.md), and [`references/effect-discipline.md`](references/effect-discipline.md). Before touching gradients, noise, or glass, pass **Gate 1**:
- Lock a 1-line concept: `Subject → Signature Form → 2–3 Unmistakable Features`.
- **Anti-Clipart & Anti-Rounded-Block Rule**: Reject Level-1 generic clipart (folded paper, horizontal text lines, generic boxes, lightning bolts) and stacked generic rounded rectangles. If the raw monochrome silhouette is not distinctive and memorable on its own, redesign before adding any effects.
- **Gate 2 (Single Focal Accent & Restraint)**: Default to calm neutral surfaces or one airy restrained tint—never high-saturation rainbow gradients. Configure [`templates/app-icon.template.json`](templates/app-icon.template.json) with shared geometric proportions/radii, `1` primary silhouette (`≤ 3–5` primitives), and only effects justified by the design (`INNER_SHADOW`, `DROP_SHADOW`, `LAYER_BLUR`, `BACKGROUND_BLUR`, `PROGRESSIVE_BLUR`, `NOISE`, `TEXTURE`).

*Done when*: `<name>.icon.json` passes Gate 1 & Gate 2 with 1 distinctive non-clipart silhouette, consistent key-light direction, zero placeholder tokens, and zero unmotivated shadows or borders.

### A2. Render the `1024×1024` master PNG (and optional `.icon` bundle) & verify
```bash
node scripts/render-icon.mjs path/to/app.icon.json --out path/to/icon-1024.png [--composer path/to/App.icon]
node scripts/verify-icon.mjs --strict path/to/app.icon.json path/to/icon-1024.png
```

*Done when*: `render-icon.mjs` produces a `1024×1024` RGBA PNG and `verify-icon.mjs --strict` exits `0` with 0 errors/warnings.

### A3. Pass Gate 3 (Contact-Sheet Render & 3-Question Visual Self-Audit)
Passing `verify-icon.mjs --strict` is necessary but **not sufficient**. Always render the 3-backdrop + 3-scale QA sheet and inspect it visually:

```bash
node scripts/qa-sheet.mjs path/to/icon-1024.png --out /tmp/icon-qa.png
```

Answer all three questions honestly against [`references/qa-checklist.md`](references/qa-checklist.md) and [`references/effect-discipline.md`](references/effect-discipline.md):
1. **Blind recognition**: Hide the app name—does it read distinctly in 3 seconds without looking like generic stock clipart?
2. **Visual restraint**: Zero muddy rainbow gradients, zero plastic outer strokes, zero heavy shadow abuse or unmotivated glass?
3. **Subtraction**: Would removing any layer, bar, or effect make the icon cleaner?

Fix every failing answer before exporting.

*Done when*: clean Apple squircle edge on Magenta, crisp contrast on both `#FFFFFF` and `#050505`, all 3 visual self-audit questions pass, and the `16px` thumbnail stays unmistakable.

### A4. Export multi-platform bundle
Read [`references/export-matrix.md`](references/export-matrix.md) and export the target preset (`web`, `macos`, `tauri`, `ios`, `android`, or `all`):

```bash
node scripts/export-icons.mjs path/to/icon-1024.png --preset tauri --out ./dist/icons
```

*Done when*: `export-icons.mjs` exits `0` with all required platform PNGs, `.ico`, and `.icns` (on macOS) generated.

---

## Workflow B: Custom Functional / UI Icons (`24×24`)

### B1. Confirm library boundary and lock construction
Read [`references/ui-icon-spec.md`](references/ui-icon-spec.md). Verify the icon is genuinely custom (not already in Lucide/SF Symbols). Lock `keyline`, `stroke.width` (`1.75` default; `2` for Lucide drop-in), and color mode (`currentColor` monochrome vs. layered duotone backplate) in [`templates/ui-icon.template.json`](templates/ui-icon.template.json).

*Done when*: kebab-case name, single metaphor, optical keyline, and stroke weight are locked.

### B2. Author `24×24` SVG and verify
Author a self-contained `viewBox="0 0 24 24"` SVG inside `[2, 22]` with `stroke-linecap="round"`, `stroke-linejoin="round"`, and `stroke="currentColor"`. Run:

```bash
node scripts/verify-icon.mjs --type ui --strict path/to/icons/
```

*Done when*: `verify-icon.mjs --type ui --strict` exits `0` with 0 errors/warnings.

---

## Reference pointers

- [`templates/app-icon.template.json`](templates/app-icon.template.json) & [`templates/ui-icon.template.json`](templates/ui-icon.template.json) — Figma-faithful, palette-neutral layer-tree templates.
- [`references/apple-icon-spec.md`](references/apple-icon-spec.md) — Exact Apple Continuous Squircle geometry (`78px / 324px`), full-bleed standard, and 16px legibility thresholds.
- [`references/layer-effects-spec.md`](references/layer-effects-spec.md) — 1:1 Figma node property mapping (`fills[]`, `strokes[]`, `INNER_SHADOW`, `DROP_SHADOW`, `LAYER_BLUR`, `BACKGROUND_BLUR`, `NOISE`) and Apple `.icon` bundle output.
- [`references/effect-discipline.md`](references/effect-discipline.md) — Zero-default-effects principle, safe optical parameter ranges, and anti-cheapness blacklist.
- [`references/ui-icon-spec.md`](references/ui-icon-spec.md) — Library-first boundary, `24×24` keylines, stroke grammar, and `icon-manifest.json`.
- [`references/export-matrix.md`](references/export-matrix.md) & [`references/qa-checklist.md`](references/qa-checklist.md) — Platform size tables and binary QA gates.
- [`scripts/render-icon.mjs`](scripts/render-icon.mjs) · [`scripts/qa-sheet.mjs`](scripts/qa-sheet.mjs) · [`scripts/verify-icon.mjs`](scripts/verify-icon.mjs) · [`scripts/export-icons.mjs`](scripts/export-icons.mjs) — Zero-dependency deterministic toolchain.
