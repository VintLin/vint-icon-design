---
name: vint-icon
description: Design, render, verify, and export icons using a unified parameterized layer-stack template—covering (1) Apple-spec 1024×1024 App Icons built from composable layers (exact Apple Continuous Squircle mask, directional gradient, fine noise/matte grain, inner rim bevel, drop/ambient shadows, real backdrop-filter frosted glass, and specular accents) with multi-platform PNG/ICO/ICNS/Tauri/Web/iOS/Android export, and (2) custom 24×24 functional UI icons & layered badges. Use when designing an app icon, authoring custom domain UI icons, running Light/Dark/Magenta QA contact sheets, or packaging multi-platform icon bundles. Do not use for technical diagrams/charts (use vint-draw) or generic utility button sets already covered by Lucide/SF Symbols.
---

Design and build icons as **composable geometric layers with tunable optical effects**—never hardcoded color presets—backed by exact Apple Continuous Squircle geometry, deterministic rendering (`scripts/render-icon.mjs`), Light/Dark/Magenta visual QA (`scripts/qa-sheet.mjs`), validation (`scripts/verify-icon.mjs`), and multi-platform export (`scripts/export-icons.mjs`).

## Core invariants

1. **Template-driven, zero hardcoded colors or styles**: Start every icon from the unified parameter template ([`templates/app-icon.template.json`](templates/app-icon.template.json) or [`templates/ui-icon.template.json`](templates/ui-icon.template.json)). Derive colors, surface finish, and motif from the target product's brand—never force fixed preset palettes.
2. **Exact Apple Continuous Squircle (`1024×1024`)**: App Icon masters default to full-bleed `1024×1024` RGBA with Apple's continuous superellipse mask (`78px` / `7.62%` 45° diagonal inset, straight tangent at `324px`, superellipse `n ≈ 4.4`).
3. **One-symbol clarity & consistent key light**: Every icon communicates **one unmistakable metaphor** (`≥ 44px` minimum primary cutout on `1024px`, `≥ 2px` gap on `24×24`). Base gradient, rim bevel, drop shadows, glass refraction, and specular accents must agree on one key-light direction.
4. **Mandatory contact-sheet QA**: Never ship an App Icon without inspecting it on **Light (`#FFFFFF`), Dark (`#050505`), Magenta (`#FF00FF` alpha check), and `64 / 32 / 16px` scale** via `scripts/qa-sheet.mjs`.

## Track selection

- **Track A — App Icons & Multi-Platform Bundles (Primary)**: Desktop (macOS / Windows / Tauri), Web/PWA, iOS, and Android app icons built via the 5-layer template → follow **Workflow A**.
- **Track B — Custom Functional / UI Icons & Badges**: Standard 16–24px utility buttons should reuse Lucide/Phosphor/SF Symbols + `icon-manifest.json`; use **Workflow B** when authoring custom domain symbols or layered semantic file badges on `24×24`.

---

## Workflow A: App Icons (Layered Template → Render → QA → Export)

Execute in order. Satisfy each step's exit check before moving on.

### A1. Lock metaphor, brand palette, and layer configuration
Read [`references/apple-icon-spec.md`](references/apple-icon-spec.md) and [`references/layer-effects-spec.md`](references/layer-effects-spec.md). Inspect the target project's existing tokens/brand (if any) and configure each layer of [`templates/app-icon.template.json`](templates/app-icon.template.json):
- `mask`: `"apple-squircle"` (`inset: 0` full-bleed default; `inset: 100` only for legacy macOS inset).
- `base`: surface gradient + optional `sheen`, `noise` (matte grain), and `rimBevel` (edge catchlight for dark/light dock contrast).
- `plate` *(optional)*: floating card or capsule with `glass` (`backdrop-filter: blur()`), `shadow` (drop or colored ambient glow), and `innerShadow`.
- `symbol`: clean boolean SVG paths (`mode: "svg"`) or geometric monogram (`mode: "text"`) with directional `shadow`.
- `accents[]` *(optional)*: focal `glint` dot or minimal `svg` highlight/sparkle.

*Done when*: a project-specific `<name>.icon.json` exists with 1 clear metaphor, consistent key-light angle, and zero placeholder color tokens left.

### A2. Render the `1024×1024` master PNG and verify
Compile and render the layer-stack spec to a transparent RGBA PNG, then run automated validation:

```bash
node scripts/render-icon.mjs path/to/app.icon.json --out path/to/icon-1024.png
node scripts/verify-icon.mjs --strict path/to/app.icon.json path/to/icon-1024.png
```

*Done when*: `render-icon.mjs` outputs a `1024×1024` RGBA PNG and `verify-icon.mjs --strict` exits `0` with 0 errors/warnings.

### A3. Run Contact-Sheet Visual QA
Generate the 3-backdrop + 3-scale QA sheet and inspect the rendered PNG against [`references/qa-checklist.md`](references/qa-checklist.md):

```bash
node scripts/qa-sheet.mjs path/to/icon-1024.png --out /tmp/icon-qa.png
```

*Done when*: the squircle edge is clean on Magenta (`#FF00FF`), clearly separated on both `#FFFFFF` and `#050505`, lighting/glass/noise look cohesive, and the `16px` thumbnail stays recognizable.

### A4. Export multi-platform bundle
Read [`references/export-matrix.md`](references/export-matrix.md) to pick the target preset (`web`, `macos`, `tauri`, `ios`, `android`, or `all`) and run:

```bash
node scripts/export-icons.mjs path/to/icon-1024.png --preset tauri --out ./dist/icons
```

*Done when*: `export-icons.mjs` exits `0` with all required platform PNGs, `.ico`, and `.icns` (on macOS) generated.

---

## Workflow B: Custom Functional / UI Icons (`24×24`)

### B1. Confirm library boundary and lock construction
Read [`references/ui-icon-spec.md`](references/ui-icon-spec.md). Verify the icon is genuinely custom (not already in Lucide/SF Symbols). Configure [`templates/ui-icon.template.json`](templates/ui-icon.template.json) to lock `keyline` (`circle` / `square` / `vertical` / `horizontal`), `stroke.width` (`1.75` default; `2` for Lucide drop-in), and color mode (`currentColor` monochrome vs. layered duotone backplate).

*Done when*: each icon has a kebab-case name, single metaphor, optical keyline, and stroke weight locked.

### B2. Author `24×24` SVG and verify
Author a self-contained `viewBox="0 0 24 24"` SVG inside the `[2, 22]` live area with `stroke-linecap="round"`, `stroke-linejoin="round"`, and `stroke="currentColor"` (plus optional `fill-opacity="0.14–0.20"` backplate for duotone badges). Run:

```bash
node scripts/verify-icon.mjs --type ui --strict path/to/icons/
```

*Done when*: `verify-icon.mjs --type ui --strict` exits `0` with 0 errors/warnings and every icon reads cleanly at `16px` on Light & Dark backgrounds.

---

## Reference pointers

- [`templates/app-icon.template.json`](templates/app-icon.template.json) & [`templates/ui-icon.template.json`](templates/ui-icon.template.json) — Unified, palette-neutral layer-stack parameter templates.
- [`references/apple-icon-spec.md`](references/apple-icon-spec.md) — **Read in Step A1.** Exact Apple Continuous Squircle path (`78px / 324px`), full-bleed standard, optical core, and 16px legibility thresholds.
- [`references/layer-effects-spec.md`](references/layer-effects-spec.md) — **Read in Step A1.** Per-layer parameter tuning guide for gradients, noise grain, rim bevel, drop/ambient shadows, `backdrop-filter` frosted glass, and specular glints.
- [`references/ui-icon-spec.md`](references/ui-icon-spec.md) — **Read in Step B1.** Library-first boundary, `24×24` keylines, stroke grammar, duotone layering, and `icon-manifest.json`.
- [`references/export-matrix.md`](references/export-matrix.md) — **Read in Step A4.** Multi-platform size tables and rasterizer/resizer toolchain.
- [`references/qa-checklist.md`](references/qa-checklist.md) — **Read in Step A3 & B2.** Binary pass/fail acceptance gates.
- [`scripts/render-icon.mjs`](scripts/render-icon.mjs) · [`scripts/qa-sheet.mjs`](scripts/qa-sheet.mjs) · [`scripts/verify-icon.mjs`](scripts/verify-icon.mjs) · [`scripts/export-icons.mjs`](scripts/export-icons.mjs) — Zero-dependency deterministic toolchain.
