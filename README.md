<p align="right">
  <strong>English</strong> · <a href="./README.zh-CN.md">简体中文</a>
</p>

<p align="center">
  <img src="./assets/readme/hero.svg" width="100%" alt="vint-icon-design: Figma-faithful layered icon engine with Apple Continuous Squircle, contour inner shadows, layer blur, QA contact sheets, and multi-platform export">
</p>

<p align="center">
  <a href="./SKILL.md"><img src="https://img.shields.io/badge/Agent_Skill-vint--icon--design-2563EB?style=flat-square" alt="Agent Skill vint-icon-design"></a>
  <img src="https://img.shields.io/badge/node-%3E%3D20-059669?style=flat-square" alt="Node.js 20+">
  <img src="https://img.shields.io/badge/schema-Figma_Layer_Tree-18181B?style=flat-square" alt="Figma Layer Tree Schema">
  <a href="./LICENSE"><img src="https://img.shields.io/badge/license-MIT-52525B?style=flat-square" alt="MIT License"></a>
</p>

Design, render, visually QA, and package icons from an **OKLCH parametric material & Figma-faithful layer-tree engine**—authoring geometry + perceptual OKLCH `palette` + calibrated optical `material` shaders (`surface`, `solid`, `frosted-glass`, `acrylic`, `matte`, `inner-glow`, `concave`) with hard anti-slop validation (`--parametric --strict`), exact `1024×1024` Apple Continuous Squircle masking, and one-command multi-platform + Apple Icon Composer `.icon` export.

## Showcase

All three `1024×1024` transparent RGBA PNGs below are rendered directly by `scripts/render-icon.mjs` from the **same palette-neutral Figma node-tree schema** ([`templates/app-icon.template.json`](./templates/app-icon.template.json)):

<p align="center">
  <a href="./examples/obsidian-mark.icon.json"><img src="./examples/obsidian-mark.png" width="30%" alt="Anodized dark geometric monogram rendered with feathered Figma INNER_SHADOW bevel, subtle noise grain, and zero hard borders"></a>
  &nbsp;&nbsp;
  <a href="./examples/soft-acrylic.icon.json"><img src="./examples/soft-acrylic.png" width="30%" alt="Borderless translucent acrylic tile on a white Apple squircle with a dedicated LAYER_BLUR ambient halo and specular glint"></a>
  &nbsp;&nbsp;
  <a href="./examples/layered-glass.icon.json"><img src="./examples/layered-glass.png" width="30%" alt="Cobalt-indigo satin Apple squircle with two overlapping sheets—a solid white back sheet refracted through a real BACKGROUND_BLUR frosted glass front sheet"></a>
</p>

Layer specs: [`examples/obsidian-mark.icon.json`](./examples/obsidian-mark.icon.json) · [`examples/soft-acrylic.icon.json`](./examples/soft-acrylic.icon.json) · [`examples/layered-glass.icon.json`](./examples/layered-glass.icon.json) · Custom `24×24` UI icon: [`examples/ui-layers.svg`](./examples/ui-layers.svg).

## Features

- **OKLCH Perceptual Palette & Parametric Material Compiler**: Zero hardcoded color presets. Supply `palette: { hue, chroma, surface }` and bounded `material` parameters (`frosted-glass`, `acrylic`, `matte`, `inner-glow`, `concave`, `frost`/`grain`/`innerGlow`/`depth`, `elevation`) in [`scripts/material-compiler.mjs`](./scripts/material-compiler.mjs)—mathematically preventing muddy shadows, dark bottom inner bevels, and clashing sRGB hexes.
- **1:1 Figma Layer-Tree Engine**: Also compiles arbitrary nested Figma `squircle`, `rect`, `ellipse`, `path`, `text`, and `group` (`isMask`) nodes with stacked `fills[]`, `inside`/`center`/`outside` `strokes[]`, contour-accurate `INNER_SHADOW`, `LAYER_BLUR`, `BACKGROUND_BLUR`, `PROGRESSIVE_BLUR`, `NOISE`, and `TEXTURE`.
- **Concept-First 5-Step Workflow & Hard Gates**: [`references/effect-discipline.md`](./references/effect-discipline.md) and `verify-icon.mjs --parametric --strict` enforce 1–2 interacting elements, single optical world unity, and automated blocking of dark bottom inner shadows or muddy blur blobs.
- **Light / Dark / Alpha QA Contact Sheets**: `scripts/qa-sheet.mjs` composites rendered icons onto `#FFFFFF`, `#050505`, `#FF00FF` (alpha check), and `64 / 32 / 16px` strips before shipping.
- **Multi-Platform & Apple Icon Composer Export**: `render-icon.mjs --composer App.icon` emits native Apple Icon Composer `.icon/` bundles; `export-icons.mjs` outputs Web favicons, pure-JS `.ico`, macOS `.icns`, Tauri `src-tauri/icons/`, iOS, and Android sets with zero npm packages.

| Figma Property | Renderer Support | Restrained Use Case |
| :--- | :--- | :--- |
| **`fills[]`** | Stacked `SOLID`, `GRADIENT_LINEAR`, `GRADIENT_RADIAL`, `GRADIENT_ANGULAR` | Base surface + subtle directional sheen |
| **`strokes[]`** | `inside` / `center` / `outside`, solid or gradient | Whisper-thin `1.5px` separation on light surfaces |
| **`INNER_SHADOW`** | Contour-accurate SVG filter on any shape/squircle | Soft machined edge curvature (replaces hard borders) |
| **`LAYER_BLUR`** | Node-level Gaussian blur (`radius / 2` sigma) | Diffused colored ambient halos & soft light glints |
| **`BACKGROUND_BLUR`** | Real CSS `backdrop-filter: blur()` | Frosted glass panels over rich underlying shapes |
| **`NOISE`** | Clipped SVG `feTurbulence` (`opacity: 0.03–0.055`) | Subtle anodized matte or ceramic tactility |

## Quick Start

Install via CLI or send `https://github.com/VintLin/vint-icon-design` directly to your coding agent:

```bash
npx skills add VintLin/vint-icon-design
```

Usage prompts:

```text
Use $vint-icon-design to design a 1024x1024 Apple-spec app icon matching this project's brand palette using restrained Figma layers, run the QA contact sheet, and export a Tauri icon bundle.
```

```text
Use $vint-icon-design to replicate my Figma icon's layer stack (satin gradient, feathered inner shadow, zero hard stroke) and output both a 1024px PNG and an Apple Icon Composer .icon bundle.
```

```text
Use $vint-icon-design to author 4 custom 24x24 currentColor UI icons (1.75px round stroke) complementing our Lucide set.
```

Run the local pipeline directly:

```bash
# 1. Render 1024x1024 RGBA PNG (and optional Apple Icon Composer .icon bundle)
node scripts/render-icon.mjs examples/obsidian-mark.icon.json --out ./dist/icon-1024.png --composer ./dist/Obsidian.icon

# 2. Validate parametric or Figma .icon.json specs, PNG masters, and SVG icons
node scripts/verify-icon.mjs --strict examples/
node scripts/verify-icon.mjs --parametric --strict path/to/app.icon.json

# 3. Generate Light / Dark / Magenta + 16px QA contact sheet
node scripts/qa-sheet.mjs examples/obsidian-mark.png examples/soft-acrylic.png examples/layered-glass.png --out ./dist/qa-sheet.png

# 4. Export Tauri or Web platform bundle from the rendered PNG
node scripts/export-icons.mjs examples/obsidian-mark.png --preset tauri --out ./dist/tauri-icons
```

## Architecture & Docs

- **Requirements**: Node.js `20+`, zero npm dependencies. `render-icon.mjs` and `qa-sheet.mjs` use local headless Chrome/Chromium; `export-icons.mjs` resizes PNGs via macOS `sips`, ImageMagick, or Chrome, packs `.ico` natively in JS, and builds `.icns` via macOS `iconutil` (retaining `.iconset/` off macOS).
- **Boundaries**: Focused on Figma-faithful App Icons and custom `24×24` domain UI icons/badges. For common utility buttons, prefer Lucide/SF Symbols with an `icon-manifest.json`; for technical diagrams or charts, use [`vint-draw`](https://github.com/VintLin/vint-draw).
- **Full Documentation**: [`SKILL.md`](./SKILL.md) · [`templates/app-icon.template.json`](./templates/app-icon.template.json) · [`references/apple-icon-spec.md`](./references/apple-icon-spec.md) · [`references/layer-effects-spec.md`](./references/layer-effects-spec.md) · [`references/effect-discipline.md`](./references/effect-discipline.md) · [`references/ui-icon-spec.md`](./references/ui-icon-spec.md) · [`references/export-matrix.md`](./references/export-matrix.md) · [`references/qa-checklist.md`](./references/qa-checklist.md).

## Star History

<a href="https://www.star-history.com/#VintLin/vint-icon-design&Date">
 <picture>
   <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/svg?repos=VintLin/vint-icon-design&type=Date&theme=dark" />
   <source media="(prefers-color-scheme: light)" srcset="https://api.star-history.com/svg?repos=VintLin/vint-icon-design&type=Date" />
   <img alt="Star History Chart" src="https://api.star-history.com/svg?repos=VintLin/vint-icon-design&type=Date" />
 </picture>
</a>

## License

[MIT](./LICENSE)
