<p align="right">
  <strong>English</strong> · <a href="./README.zh-CN.md">简体中文</a>
</p>

<p align="center">
  <img src="./assets/readme/hero.svg" width="100%" alt="vint-icon: Apple-spec layered icon engine with matte noise, frosted glass, shadows, QA contact sheets, and multi-platform export">
</p>

<p align="center">
  <a href="./SKILL.md"><img src="https://img.shields.io/badge/Agent_Skill-vint--icon-2563EB?style=flat-square" alt="Agent Skill vint-icon"></a>
  <img src="https://img.shields.io/badge/node-%3E%3D20-059669?style=flat-square" alt="Node.js 20+">
  <img src="https://img.shields.io/badge/mask-Apple_Squircle_1024-18181B?style=flat-square" alt="Apple Squircle 1024">
  <a href="./LICENSE"><img src="https://img.shields.io/badge/license-MIT-52525B?style=flat-square" alt="MIT License"></a>
</p>

Design, render, visually QA, and package icons from **one unified 5-layer template**—combining Apple's exact `1024×1024` Continuous Squircle geometry with tunable per-layer effects (gradients, matte noise grain, rim bevels, drop/ambient shadows, real `backdrop-filter` frosted glass, and specular glints) and one-command multi-platform export.

## Showcase

All three `1024×1024` transparent RGBA PNGs below are rendered directly by `scripts/render-icon.mjs` from the **same unified template** ([`templates/app-icon.template.json`](./templates/app-icon.template.json))—differing only in per-layer configuration:

<p align="center">
  <a href="./examples/matte-aperture.icon.json"><img src="./examples/matte-aperture.png" width="30%" alt="Matte aperture app icon rendered with directional gradient, fine noise grain, rim bevel, and drop-shadowed white ring"></a>
  &nbsp;&nbsp;
  <a href="./examples/glass-capsule.icon.json"><img src="./examples/glass-capsule.png" width="30%" alt="Frosted glass capsule app icon rendered with real backdrop-filter blur, specular glass border, and 4-point star accent"></a>
  &nbsp;&nbsp;
  <a href="./examples/acrylic-tile.icon.json"><img src="./examples/acrylic-tile.png" width="30%" alt="Translucent acrylic card app icon rendered on a clean light Apple squircle with colored ambient shadow and upper-left specular glint"></a>
</p>

Layer specs: [`examples/matte-aperture.icon.json`](./examples/matte-aperture.icon.json) · [`examples/glass-capsule.icon.json`](./examples/glass-capsule.icon.json) · [`examples/acrylic-tile.icon.json`](./examples/acrylic-tile.icon.json) · Custom `24×24` UI icon: [`examples/ui-layers.svg`](./examples/ui-layers.svg).

## Features

- **Unified Parameterized Layer Template**: Zero hardcoded color or style presets. Configure five composable layers (`mask` → `base` → `plate` → `symbol` → `accents[]`) to match any product's own palette and material language.
- **Pixel-Faithful Apple Continuous Squircle**: Full-bleed `1024×1024` mask fitted directly to Apple's continuous corner (`78px` / `7.62%` 45° diagonal inset, `n ≈ 4.4`), avoiding the flat-tangent artifacts of circular `<rect rx="...">`.
- **Real Optical Effects Engine**: `scripts/render-icon.mjs` compiles `.icon.json` specs into HTML/CSS+SVG and renders crisp `1024×1024` RGBA PNGs with real `backdrop-filter` frosted glass, `feTurbulence` matte grain, inner rim catchlights, and directional/ambient shadows.
- **Light / Dark / Alpha Contact-Sheet QA**: `scripts/qa-sheet.mjs` composites rendered icons onto `#FFFFFF`, `#050505`, `#FF00FF` (alpha fringe check), and `64 / 32 / 16px` strips so defects are caught before shipping.
- **One-Command Multi-Platform Export**: `scripts/export-icons.mjs` accepts either rendered `.png` or `.svg` masters and outputs Web favicons, pure-JS multi-size `.ico`, macOS `.icns`, Tauri `src-tauri/icons/`, iOS `AppIcon`, and Android `mipmap-*` bundles with zero npm packages.

| Layer | Configurable Effects | Typical Role |
| :---: | :--- | :--- |
| **L0 · `mask`** | `apple-squircle` (`0` or `100` inset), `rounded-rect`, `circle` | Exact Apple silhouette clipping |
| **L1 · `base`** | Solid / linear / radial gradient, `sheen`, `noise` grain, `rimBevel` | Matte, metallic, or clean light substrate |
| **L2 · `plate`** | Floating card / capsule, `glass` (`backdrop-filter`), `shadow`, `innerShadow` | Frosted glass or translucent floating tile |
| **L3 · `symbol`** | Boolean SVG paths or geometric monogram, drop `shadow` | Primary high-contrast foreground mark |
| **L4 · `accents[]`** | `glint` indicator dot + radial glow, or custom `svg` sparkle | Focal lighting & brand motif |

## Quick Start

Install via CLI or send `https://github.com/VintLin/vint-icon` directly to your coding agent:

```bash
npx skills add VintLin/vint-icon
```

Usage prompts:

```text
Use $vint-icon to configure a 1024x1024 Apple-spec layered app icon matching this project's brand palette, run the QA contact sheet, and export a Tauri icon bundle.
```

```text
Use $vint-icon to create an app icon with a fine-grain matte dark base, a frosted glass capsule layer, and a crisp geometric centerpiece.
```

```text
Use $vint-icon to author 4 custom 24x24 currentColor UI icons (1.75px round stroke) that complement our existing Lucide set.
```

Run the local pipeline directly:

```bash
# 1. Render a 1024x1024 RGBA master PNG from a layer-stack spec
node scripts/render-icon.mjs examples/glass-capsule.icon.json --out ./dist/icon-1024.png

# 2. Validate spec, PNG dimensions/RGBA, and SVG icons
node scripts/verify-icon.mjs --strict examples/

# 3. Generate Light / Dark / Magenta + 16px QA contact sheet
node scripts/qa-sheet.mjs examples/matte-aperture.png examples/glass-capsule.png examples/acrylic-tile.png --out ./dist/qa-sheet.png

# 4. Export a complete Tauri or Web icon bundle from the rendered PNG
node scripts/export-icons.mjs examples/glass-capsule.png --preset tauri --out ./dist/tauri-icons
```

## Architecture & Docs

- **Requirements**: Node.js `20+` with zero npm dependencies. `render-icon.mjs` and `qa-sheet.mjs` use local headless Chrome/Chromium; `export-icons.mjs` resizes PNGs via macOS `sips`, ImageMagick, or Chrome, packs `.ico` natively in JS, and builds `.icns` via macOS `iconutil` (retaining `.iconset/` off macOS).
- **Boundaries**: Focused on layered App Icons and custom domain `24×24` UI icons/badges. For common utility buttons (`search`, `settings`, `close`), prefer Lucide/SF Symbols with an `icon-manifest.json`; for technical diagrams or charts, use [`vint-draw`](https://github.com/VintLin/vint-draw).
- **Full Documentation**: [`SKILL.md`](./SKILL.md) · [`templates/app-icon.template.json`](./templates/app-icon.template.json) · [`references/apple-icon-spec.md`](./references/apple-icon-spec.md) · [`references/layer-effects-spec.md`](./references/layer-effects-spec.md) · [`references/ui-icon-spec.md`](./references/ui-icon-spec.md) · [`references/export-matrix.md`](./references/export-matrix.md) · [`references/qa-checklist.md`](./references/qa-checklist.md).

## Star History

<a href="https://www.star-history.com/#VintLin/vint-icon&Date">
 <picture>
   <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/svg?repos=VintLin/vint-icon&type=Date&theme=dark" />
   <source media="(prefers-color-scheme: light)" srcset="https://api.star-history.com/svg?repos=VintLin/vint-icon&type=Date" />
   <img alt="Star History Chart" src="https://api.star-history.com/svg?repos=VintLin/vint-icon&type=Date" />
 </picture>
</a>

## License

[MIT](./LICENSE)
