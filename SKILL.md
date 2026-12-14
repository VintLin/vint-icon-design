---
name: vint-icon
description: Design, verify, and export self-contained vector icons in a unified tactile visual language—covering (1) functional/UI icons (24×24 optical keylines, crisp round-cap strokes, currentColor & semantic duotone adaptation) and (2) App icons (1024×1024 squircle masters in Graphite Matte, Frosted Acrylic, or Ceramic Hairline materials with multi-platform PNG/favicon/ICO/ICNS/Tauri export). Use when designing a new desktop/web/mobile app icon, authoring custom UI or file-type SVG icon sets, auditing SVG icons, or exporting multi-platform icon bundles. Do not use for technical diagrams or charts (use vint-draw) or full-page UI layouts.
---

Produce clean, self-contained vector icons in two coordinated tracks—**Functional / UI Icons** (`24×24` optical grid) and **App Icons** (`1024×1024` master squircle)—backed by deterministic SVG validation (`scripts/verify-icon.mjs`) and multi-platform export (`scripts/export-icons.mjs`).

## Core invariants

1. **One visual family, two strict grids**: Author **UI icons** on `viewBox="0 0 24 24"` with a `2px` safe margin (`20×20` live area), `stroke-linecap="round"`, `stroke-linejoin="round"`, and `stroke="currentColor"`. Author **App icons** on `viewBox="0 0 1024 1024"` using a continuous squircle silhouette and optical foreground core (`~56–62%` of canvas).
2. **One-symbol clarity & 16px legibility**: Every icon communicates **one unmistakable metaphor**. Never cram 3+ overlapping metaphors or tiny text into an App icon; maintain minimum primary cutout/stroke width `≥ 44px` on `1024×1024` (or `≥ 2px` gap on `24×24`) so silhouettes stay sharp at `16×16`.
3. **Adaptive theming & semantic restraint**: Monochrome UI icons inherit theme color via `currentColor` with zero hardcoded hex fills. Duotone UI badges and App icons pull exclusively from [`references/design-tokens.json`](references/design-tokens.json) (neutral Graphite/Ceramic surfaces + at most one restrained Tailwind macaron accent).
4. **Zero external dependencies in SVG**: Every SVG is self-contained XML—zero `<script>`, `<foreignObject>`, `<image>`, remote `@import`, event handlers, or local filesystem paths.

## Track selection

Select the track before starting:
- **Track A — Functional / UI Icons** (toolbar buttons, navigation glyphs, status indicators, file-type badges, semantic icon manifests): follow **Workflow A**.
- **Track B — App Icons & Multi-Platform Bundles** (desktop/macOS/Windows/Tauri/Web/iOS/Android app icons, favicons, `.ico`/`.icns` packages): follow **Workflow B**.

If a request asks for both (e.g., an app icon plus a matching set of sidebar/file icons), complete Track B first to lock the brand metaphor and accent color, then run Track A.

---

## Workflow A: Functional / UI Icons

Execute in order. Satisfy each step's exit check before moving on.

### A1. Audit domain semantics and icon inventory
List every required icon slot, its UI surface (`16px` compact / `20px` toolbar / `24px` default), and whether it is **monochrome stroke** (default) or **semantic duotone** (e.g., file-type or folder badges). Read [`references/ui-icon-spec.md`](references/ui-icon-spec.md) to lock stroke weight (`1.75` default; `2` when dropping into a Lucide set), keyline class (circle / square / vertical / horizontal), and manifest naming.

*Done when*: each icon has a kebab-case ID, a single visual metaphor, a keyline shape, and a color mode (`currentColor` or semantic token).

### A2. Author pixel-snapped `24×24` SVGs
Build each icon on `viewBox="0 0 24 24"` inside the `[2, 22]` live area using integer or `0.5` coordinates, `fill="none"`, `stroke="currentColor"`, `stroke-linecap="round"`, and `stroke-linejoin="round"`. For multi-icon apps, maintain a single semantic `icon-manifest.json` mapping product concepts to icon filenames so metaphors never drift.

*Done when*: every SVG sits cleanly inside the `20×20` optical keyline with balanced visual weight across siblings and zero hardcoded light-only hex strokes (unless explicitly a semantic duotone badge).

### A3. Verify compliance and optical consistency
Run the deterministic icon validator across all authored UI icons:

```bash
node scripts/verify-icon.mjs --type ui --strict path/to/icons/
```

Inspect the icons at `16px` and `24px` on both light (`#FFFFFF`) and dark (`#050505`) surfaces against [`references/qa-checklist.md`](references/qa-checklist.md).

*Done when*: `verify-icon.mjs --type ui --strict` exits `0` with 0 errors/warnings and every icon passes the 16px optical weight check.

---

## Workflow B: App Icons & Multi-Platform Export

Execute in order. Satisfy each step's exit check before moving on.

### B1. Lock brand metaphor, silhouette, and surface material
Read [`references/app-icon-spec.md`](references/app-icon-spec.md) and [`references/design-tokens.json`](references/design-tokens.json). Choose:
- **One primary mark**: geometric monogram, negative-space cutout, or minimal hardware/tool emblem.
- **One surface recipe**:
  1. **Graphite Matte** — brushed obsidian gradient + crisp top rim bevel + bold `#FFFFFF` floating/embossed glyph (best for pro developer/productivity tools).
  2. **Frosted Acrylic** — luminous macaron-tinted rounded glass tile floating in the macOS optical inset with ambient colored shadow and a single specular highlight/jewel dot (best for calm consumer/media/capture tools).
  3. **Ceramic Hairline** — light-first `#FFFFFF`/`#F4F4F2` ceramic squircle with `#09090B` ink geometry and a restrained single macaron accent (best for editorial/utility tools).

*Done when*: metaphor, silhouette mode (full-bleed squircle vs. macOS inset tile), surface recipe, and accent token (0 or 1 accent) are locked.

### B2. Author the `1024×1024` master SVG
Construct a single self-contained `viewBox="0 0 1024 1024"` master SVG with exact squircle geometry, directional lighting gradients, crisp inner rim bevel, and optical-centered foreground glyph (safe core `~560–640px`, minimum feature width `≥ 44px`). Use unique gradient/filter IDs scoped to the icon name so multiple icons can safely coexist on a showcase page.

*Done when*: the master SVG renders cleanly at `1024px`, `128px`, `32px`, and `16px` with clear figure-ground contrast and zero clipping.

### B3. Verify master SVG and export platform bundle
Validate the master SVG first:

```bash
node scripts/verify-icon.mjs --type app --strict path/to/icon.svg
```

Then read [`references/export-matrix.md`](references/export-matrix.md) to pick the target preset (`web`, `macos`, `tauri`, `ios`, `android`, or `all`) and run the deterministic exporter:

```bash
node scripts/export-icons.mjs path/to/icon.svg --preset tauri --out ./dist/icons
```

Preview the exported `1024px` master alongside `32px` and `16px` PNGs against [`references/qa-checklist.md`](references/qa-checklist.md).

*Done when*: `verify-icon.mjs --type app --strict` exits `0`, `export-icons.mjs` exits `0` with all required platform sizes present (or reports an explicit host-platform notice if `.icns` is skipped off macOS), and the `16px` export remains recognizable.

---

## Reference pointers

- [`references/design-tokens.json`](references/design-tokens.json) — Light/dark neutral tokens, 5 restrained Tailwind macaron accents, Graphite Matte / Frosted Acrylic / Ceramic Hairline surface stops, and grid constants.
- [`references/app-icon-spec.md`](references/app-icon-spec.md) — **Read in Step B1 & B2.** Continuous squircle path math, macOS optical safe zones, 3 surface material recipes, lighting/bevel rules, and 16px legibility thresholds.
- [`references/ui-icon-spec.md`](references/ui-icon-spec.md) — **Read in Step A1 & A2.** `24×24` optical keylines, stroke weight system (`1.5` / `1.75` / `2`), `currentColor` vs. semantic duotone badges, and `icon-manifest.json` conventions.
- [`references/export-matrix.md`](references/export-matrix.md) — **Read in Step B3.** Complete size tables for Web/Favicon, macOS `.icns`, Windows `.ico`, Tauri Desktop, iOS, and Android.
- [`references/qa-checklist.md`](references/qa-checklist.md) — **Read in Step A3 & B3.** Binary pass/fail acceptance gates for UI icons, App icons, and exported bundles.
- [`scripts/verify-icon.mjs`](scripts/verify-icon.mjs) — **Run in Step A3 & B3.** Zero-dependency Node.js validator for SVG structure, viewBox, grid/stroke discipline, safe zones, security tags, and path leaks.
- [`scripts/export-icons.mjs`](scripts/export-icons.mjs) — **Run in Step B3.** Zero-dependency Node.js multi-platform exporter (PNG, multi-size `.ico`, macOS `.icns`, Web favicons, Tauri/iOS/Android sets) with graceful rasterizer detection.
