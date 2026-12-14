---
name: vint-icon-design
description: Design, render, verify, and export icons using a Figma-faithful universal layer-tree template—covering (1) Apple-spec 1024×1024 App Icons built from arbitrary nested nodes (fills[], inside/center/outside strokes[], INNER_SHADOW, DROP_SHADOW, LAYER_BLUR, BACKGROUND_BLUR, PROGRESSIVE_BLUR, NOISE, TEXTURE) with exact Apple Continuous Squircle masking, Light/Dark/Magenta QA contact sheets, Apple Icon Composer .icon bundles, and multi-platform PNG/ICO/ICNS/Tauri/Web/iOS/Android export, and (2) custom 24×24 functional UI icons & layered badges. Use when designing an app icon, replicating Figma layer styling in code, auditing icon quality, or packaging multi-platform icon bundles. Do not use for technical diagrams/charts (use vint-draw) or generic utility buttons already covered by Lucide/SF Symbols.
---

Design and render icons using a **Figma-faithful universal layer-tree model** (`schemaVersion: "2.0"`)—with zero hardcoded color presets and zero default shadows/strokes—backed by concept-first abstraction, exact Apple Continuous Squircle geometry, contour-accurate effect rendering (`scripts/render-icon.mjs`), Light/Dark/Magenta visual QA (`scripts/qa-sheet.mjs`), validation (`scripts/verify-icon.mjs`), and multi-platform export (`scripts/export-icons.mjs`).

## Core invariants

1. **Concept & element abstraction first (zero JSON before locking the brief)**: Abstract the product's core verb into **1–2 core visual elements** (clear primary-vs-detail hierarchy, with physical interaction if 2 elements exist) and an **original material/color world** before writing any coordinates. Never clone another app's base skin.
2. **Parametric Material + OKLCH Gate (no ad-hoc raw CSS/shadow hacks)**: Start from [`templates/app-icon.template.json`](templates/app-icon.template.json). Author **geometry + OKLCH `palette.{hue, chroma, surface}` + calibrated `material` parameters** (`surface`, `solid`, `frosted-glass`, `acrylic`, `matte`, `inner-glow`, `concave`, bounded `frost`/`grain`/`innerGlow`/`depth` `0..1`, `elevation: none|subtle|float`). Enforce with `verify-icon.mjs --parametric --strict`. Reserve raw Figma `fills[]`/`strokes[]`/`effects[]` solely for 1:1 Figma replication.
3. **Unified optical world, polarity, color-science safety & weight/shape contrast**: Read [`references/effect-discipline.md`](references/effect-discipline.md) before styling. Default to near-white or near-black bases with opposite-polarity foregrounds; never stack same-hue monochrome (light green base + dark green mark), never pair warm peach/beige bases with green/cyan foregrounds (simultaneous-contrast muddying), and keep colored translucent `acrylic` on pure neutral bases; always pair **asymmetric visual weight & shape** (1 solid anchor + 1 translucent `frosted-glass` / airy `acrylic` with distinct geometry, never two identical-weight twin blocks).
4. **Exact Apple Continuous Squircle (`1024×1024`) & mandatory contact-sheet QA**: App Icon masters default to full-bleed `1024×1024` RGBA with Apple's continuous superellipse mask (`78px` / `7.62%` 45° diagonal inset, straight tangent at `324px`, `n ≈ 4.4`), inspected on **Light (`#FFFFFF`), Dark (`#050505`), Magenta (`#FF00FF`), and `64 / 32 / 16px`** via `scripts/qa-sheet.mjs`.

## Track selection

- **Track A — App Icons & Multi-Platform Bundles (Primary)**: macOS / Windows / Tauri / Web / iOS / Android app icons & Apple Icon Composer `.icon` packages → follow **Workflow A**.
- **Track B — Custom Functional / UI Icons (`24×24`)**: Reuse Lucide/Phosphor/SF Symbols + `icon-manifest.json` for standard utility buttons; use **Workflow B** for custom domain symbols or layered semantic file badges.

---

## Workflow A: App Icons (Concept Abstraction → Figma Layer Tree → Render → 3-Question QA → Export)

### A1. Abstract the concept, core elements, and material world (Zero JSON — Gate 1)
Read [`references/effect-discipline.md`](references/effect-discipline.md) and [`references/apple-icon-spec.md`](references/apple-icon-spec.md). Before touching `.icon.json`, lock a 4-part design brief:
1. **Product Verb / Essence**: One sentence naming what the product actually does at its core.
2. **1–2 Core Elements (Primary vs. Detail)**: Name **1 focal hero element** and at most **1 supporting element**. If 2 elements exist, define their **physical interaction** (overlap/refraction, interlocking cutout, or cast light)—never float an unmotivated secondary dot or shape in empty space.
3. **Blind Silhouette & Anti-Clipart Check**: Verify the raw silhouette is unmistakable without the app name—reject Level-1 clipart (folded paper, horizontal text lines, generic boxes, lightning bolts, stacked rounded blocks).
4. **Independent Material & Color World**: Derive the base surface material, lighting temperature, and single chromatic accent directly from this metaphor—never default to cloning another app's dark charcoal tile.

*Done when*: the 4-part brief is locked with `1–2` interacting elements, zero clipart, and a dedicated material/temperature direction.

### A2. Author the parametric `.icon.json` layer tree (Gate 2)
Read [`references/layer-effects-spec.md`](references/layer-effects-spec.md). Start from [`templates/app-icon.template.json`](templates/app-icon.template.json) and translate the A1 brief into:
- **OKLCH `palette`** (`hue: 0–360`, optional `baseHue: 0–360` for contrasting base undertones, `chroma: 0–0.24` with `0.12–0.15` recommended, `surface: "light-mist" | "warm-paper" | "pastel-tint" | "dark-anodized" | "tinted-satin" | "vivid-gradient"`). **Default base polarity**: prefer **near-white light surfaces** (`light-mist`, `warm-paper`, `pastel-tint`) paired with **dark/rich foreground tones** (`ink`, `accent-deep`, `accent`), OR **near-black dark surfaces** (`dark-anodized`, `tinted-satin`) paired with **white or luminous light foreground tones** (`white`, `accent-soft`, `accent`, `frosted-glass`). Always decouple `baseHue` (or use a neutral base) so tinted bases never clash with same-hue foregrounds, and reserve `vivid-gradient` solely for explicit full-color brand tiles.
- **1–2 geometry nodes with asymmetric visual weight (`material` blocks)** (`type`, `tone`, `frost`, `grain`, `innerGlow`, `depth`, `elevation`) — when using 2 foreground elements, pair **1 heavy solid anchor** (`solid` in `ink`/`accent`/`white`) with **1 light translucent counterpart** (`frosted-glass` or translucent `acrylic`), never two competing heavy opaque shapes. Never hand-write raw dark bottom `INNER_SHADOW`, muddy dark `LAYER_BLUR` shadow blobs, or fake 3D glossy radial spheres.

*Done when*: `<name>.icon.json` faithfully encodes the A1 brief via parametric `palette` + `material` with zero raw CSS/effect overrides.

### A3. Render the `1024×1024` master PNG (and optional `.icon` bundle) & pass Hard Gates
```bash
node scripts/render-icon.mjs path/to/app.icon.json --out path/to/icon-1024.png [--composer path/to/App.icon]
node scripts/verify-icon.mjs --parametric --strict path/to/app.icon.json path/to/icon-1024.png
```

*Done when*: `render-icon.mjs` produces a `1024×1024` RGBA PNG and `verify-icon.mjs --parametric --strict` exits `0` with 0 errors/warnings.

### A4. Pass Gate 3 (Contact-Sheet Render & 3-Question Visual Self-Audit)
Passing `verify-icon.mjs --strict` is necessary but **not sufficient**. Always render the 3-backdrop + 3-scale QA sheet and inspect it visually:

```bash
node scripts/qa-sheet.mjs path/to/icon-1024.png --out /tmp/icon-qa.png
```

Answer all three questions honestly against [`references/qa-checklist.md`](references/qa-checklist.md) and [`references/effect-discipline.md`](references/effect-discipline.md):
1. **Blind recognition**: Hide the app name—does it read distinctly in 3 seconds without looking like generic stock clipart or another app's cloned tile?
2. **Optical & color unity**: Same lighting/material world across all layers? Coherent temperature/chroma, with zero plastic rims, heavy shadows, or contrast-hijacking details?
3. **Subtraction**: Would removing any layer or effect make the icon cleaner and stronger?

Fix every failing answer before exporting.

*Done when*: clean Apple squircle edge on Magenta, crisp contrast on both `#FFFFFF` and `#050505`, all 3 visual self-audit questions pass, and the `16px` thumbnail stays unmistakable.

### A5. Export multi-platform bundle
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
- [`references/layer-effects-spec.md`](references/layer-effects-spec.md) — 1:1 Figma node property mapping (`fills[]`, `strokes[]`, `INNER_SHADOW`, `DROP_SHADOW`, `LAYER_BLUR`, `BACKGROUND_BLUR`, `PROGRESSIVE_BLUR`, `NOISE`, `TEXTURE`) and Apple `.icon` bundle output.
- [`references/effect-discipline.md`](references/effect-discipline.md) — 3 Hard Craft Gates (concept abstraction, optical/color unity, visual self-audit), zero-default-effects, and calibrated optical parameter ranges.
- [`references/ui-icon-spec.md`](references/ui-icon-spec.md) — Library-first boundary, `24×24` keylines, stroke grammar, and `icon-manifest.json`.
- [`references/export-matrix.md`](references/export-matrix.md) & [`references/qa-checklist.md`](references/qa-checklist.md) — Platform size tables and binary QA gates.
- [`scripts/render-icon.mjs`](scripts/render-icon.mjs) · [`scripts/qa-sheet.mjs`](scripts/qa-sheet.mjs) · [`scripts/verify-icon.mjs`](scripts/verify-icon.mjs) · [`scripts/export-icons.mjs`](scripts/export-icons.mjs) — Zero-dependency deterministic toolchain.
