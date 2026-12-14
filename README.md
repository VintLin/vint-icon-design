<p align="right">
  <strong>English</strong> · <a href="./README.zh-CN.md">简体中文</a>
</p>

<p align="center">
  <img src="./assets/readme/hero.svg" width="100%" alt="vint-icon: Tactile App icons and 24x24 functional UI icons with automated SVG verification and multi-platform export">
</p>

<p align="center">
  <a href="./SKILL.md"><img src="https://img.shields.io/badge/Agent_Skill-vint--icon-2563EB?style=flat-square" alt="Agent Skill vint-icon"></a>
  <img src="https://img.shields.io/badge/node-%3E%3D20-059669?style=flat-square" alt="Node.js 20+">
  <img src="https://img.shields.io/badge/tracks-UI_%2B_App_Icons-18181B?style=flat-square" alt="UI and App Icon Tracks">
  <a href="./LICENSE"><img src="https://img.shields.io/badge/license-MIT-52525B?style=flat-square" alt="MIT License"></a>
</p>

Design, verify, and export self-contained vector **App icons** (`1024×1024` squircle masters) and **functional UI icons** (`24×24` optical-keyline sets) in one unified tactile visual language—with zero-dependency Node.js validation and one-command Web, macOS, Windows, Tauri, iOS, and Android packaging.

## Showcase

Representative outputs authored directly to the `vint-icon` specification (click any image to inspect the raw SVG):

<p align="center">
  <a href="./examples/app-icons-showcase.svg"><img src="./examples/app-icons-showcase.svg" width="49%" alt="App icon showcase displaying Graphite Matte, Frosted Acrylic, and Ceramic Hairline squircle icons with 32px, 24px, and 16px scale previews"></a>
  <a href="./examples/ui-icons-set.svg"><img src="./examples/ui-icons-set.svg" width="49%" alt="Functional UI icon set displaying twelve 24x24 currentColor stroke icons on optical keylines paired with four semantic duotone file badges"></a>
</p>

Standalone master SVGs ready for direct verification and export: [`examples/app-mark-obsidian.svg`](./examples/app-mark-obsidian.svg) · [`examples/app-mark-acrylic.svg`](./examples/app-mark-acrylic.svg) · [`examples/ui-icon-layers.svg`](./examples/ui-icon-layers.svg).

## Features

- **Two Coordinated Tracks**: Covers both **Functional / UI Icons** (`24×24` grid, `2px` safe margin, `1.75px` round-cap `currentColor` strokes + Lucide `2px` compatibility) and **App Icons** (`1024×1024` continuous squircle masters with `≥ 44px` cutout legibility down to `16px`).
- **Three Signature App Materials**: Distilled recipes for **Graphite Matte** (brushed dark tile + embossed white glyph), **Frosted Acrylic** (luminous tinted glass card + ambient glow + specular dot), and **Ceramic Hairline** (light-first neutral porcelain + single macaron accent).
- **Deterministic SVG Validator**: `scripts/verify-icon.mjs` checks XML validity, square `viewBox`, safe-margin clipping, stroke grammar, dark-mode adaptability, forbidden tags (`<script>`, `<foreignObject>`, `<image>`, remote URLs), and leaked personal paths.
- **One-Command Multi-Platform Export**: `scripts/export-icons.mjs` turns a single master SVG into PNG sets, pure-JS multi-size `.ico`, macOS `.icns` (via `iconutil`), Web favicons, Tauri `src-tauri/icons/`, iOS `AppIcon`, and Android `mipmap-*` bundles with zero npm packages.

| Track | Master Grid | Color & Theme Model | Deterministic Tooling |
| :--- | :---: | :--- | :--- |
| **Functional / UI Icons** | `24×24` (`20×20` live area) | `stroke="currentColor"` or adaptive semantic duotone | `node scripts/verify-icon.mjs --type ui --strict` |
| **App Icons** | `1024×1024` continuous squircle | Graphite Matte / Frosted Acrylic / Ceramic Hairline | `node scripts/verify-icon.mjs --type app --strict` + `export-icons.mjs` |

## Quick Start

Install via CLI or send `https://github.com/VintLin/vint-icon` directly to your coding agent:

```bash
npx skills add VintLin/vint-icon
```

Usage prompts:

```text
Use $vint-icon to design a 1024x1024 Graphite Matte app icon for a local-first note app and export a complete Tauri icon bundle.
```

```text
Use $vint-icon to author 8 custom 24x24 currentColor UI icons (1.75px round stroke) and a semantic icon-manifest.json for our sidebar.
```

```text
Use $vint-icon to audit our existing SVG icons under src/icons/ and flag stroke, safe-margin, or dark-mode issues.
```

Run the local validator and exporter directly:

```bash
# Validate UI and App icons
node scripts/verify-icon.mjs --strict examples/

# Preview planned outputs without writing files
node scripts/export-icons.mjs examples/app-mark-obsidian.svg --preset tauri --dry-run

# Export a complete Web or Tauri icon bundle
node scripts/export-icons.mjs examples/app-mark-obsidian.svg --preset web --out ./dist/web-icons
node scripts/export-icons.mjs examples/app-mark-obsidian.svg --preset tauri --out ./dist/tauri-icons
```

## Architecture & Docs

- **Requirements**: Node.js `20+` with zero npm dependencies. For PNG rasterization, `export-icons.mjs` automatically detects local `rsvg-convert`, `resvg`, ImageMagick (`magick`), `inkscape`, headless Chrome/Chromium, or macOS `qlmanage` + `sips`; `.ico` is packed natively in JS and `.icns` uses macOS `iconutil` (gracefully retaining `.iconset` PNGs on non-macOS hosts).
- **Boundaries**: Built for app marks, UI glyphs, favicons, and file-type badges. Not intended for technical architecture diagrams or data charts (use [`vint-draw`](https://github.com/VintLin/vint-draw)), photorealistic 3D renders, or full-page UI layouts.
- **Full Documentation**: [`SKILL.md`](./SKILL.md) · [`references/app-icon-spec.md`](./references/app-icon-spec.md) · [`references/ui-icon-spec.md`](./references/ui-icon-spec.md) · [`references/export-matrix.md`](./references/export-matrix.md) · [`references/qa-checklist.md`](./references/qa-checklist.md).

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
