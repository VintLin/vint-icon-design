# App Icon Specification (`1024×1024` Master)

This specification defines the reusable App Icon visual language distilled from tactile desktop utilities and the Vint Hairline Design System (`references/design-tokens.json`).

---

## 1. Canvas, Squircle Silhouette & Safe Zones

Author every App Icon master as a self-contained SVG on **`viewBox="0 0 1024 1024"`** (`width="1024" height="1024"`).

### Two Silhouette Modes

| Mode | Outer Plate Geometry | When to Use |
| :--- | :--- | :--- |
| **Full-Bleed Squircle (Default)** | `1024×1024` continuous squircle (or `<rect width="1024" height="1024" rx="228"/>`) | Universal master for Tauri, iOS, Android adaptive icons, Web PWA, and cross-platform export pipelines where the OS or bundler applies its own mask or shadow. |
| **macOS Optical Inset Plate** | `824×824` squircle centered at `(100, 100)` (`rx="186"`) on transparent `1024×1024` canvas with soft bottom ambient shadow | Standalone macOS `.icns` dock icons (Big Sur–Sequoia optical grid) where dock parity requires a `100px` outer breathing margin for drop shadows and crisp edge anti-aliasing. |

### Canonical Continuous Squircle Path (`1024×1024`)

A pure cubic-Bezier superellipse (`n ≈ 4.6`) avoids the abrupt tangent break of circular `<rect rx="...">` corners:

```xml
<!-- Full-bleed 1024x1024 continuous squircle -->
<path d="M 512 0 C 864 0 1024 160 1024 512 C 1024 864 864 1024 512 1024 C 160 1024 0 864 0 512 C 0 160 160 0 512 0 Z" />

<!-- macOS 824x824 optical inset squircle (100px margin) -->
<path d="M 512 100 C 795 100 924 229 924 512 C 924 795 795 924 512 924 C 229 924 100 795 100 512 C 100 229 229 100 512 100 Z" />
```

### Optical Foreground Core
- Keep primary foreground marks centered inside **`540px–660px`** (`~53%–64%` of full-bleed canvas, or `~65%–78%` of an `824px` inset plate).
- **Optical centering over geometric centering**: Asymmetric silhouettes (triangles, angled needles, letterforms like `S` or `P`) should be nudged `8–20px` toward their lighter side so visual mass feels centered.
- **Minimum primary feature width**: Every key stroke, bridge, or negative-space cutout must be **`≥ 44px`** wide on the `1024px` canvas (`≥ 4.3%`) so it resolves to at least `0.7px` at `16×16` and `1.4px` at `32×32`.

---

## 2. Three Signature Surface Materials

Choose **one** material family that matches the product's personality. Never mix contradictory lighting directions within the same icon.

### Recipe A: Graphite Matte (Monochrome Pro Tool)
*Lineage: tactile anodized dark hardware tiles with crisp white geometric marks.*

1. **Base Surface**: Diagonal top-right to bottom-left satin gradient (`#56565C` → `#2A2A2E` → `#101012`).
2. **Rim Bevel**: `3px`–`6px` inset top-edge highlight stroke using a top-to-bottom linear gradient (`rgba(255,255,255,0.28)` → `rgba(255,255,255,0.03)`), giving machined edge catchlight without harsh outlines.
3. **Foreground Glyph**: Pure `#FFFFFF` bold geometric monogram or negative-space cutout.
4. **Depth**: Subtle directional cast shadow (`dx="12" dy="16" stdDeviation="10"`, `flood-color="#000000" flood-opacity="0.34"`) beneath the white glyph so it reads as physically seated on the matte tile.
5. **Accent Rule**: 0 accents by default; optionally 1 single macaron dot/pin (`≤ 10%` of glyph area).

### Recipe B: Frosted Acrylic (Calm Tactile Glass)
*Lineage: luminous translucent rounded glass cards with ambient color glow and hardware indicator dot.*

1. **Backdrop**: Clean white squircle (or transparent macOS inset) framing a floating rounded tile (`580×580` to `640×640`, `rx="108"`).
2. **Tile Fill**: Soft luminous vertical/diagonal gradient from one `vint-design-core` macaron family (e.g., Blue `#88C2FF → #60A5FA → #3B82F6`).
3. **Specular Edge**: Crisp `2px`–`3px` inner top-right rim highlight (`rgba(255,255,255,0.72)` fading to `0.15`).
4. **Ambient Shadow**: Soft colored drop shadow (`dx="8" dy="20" stdDeviation="28"`, tinted to the tile's `solid` hue at `0.30` opacity).
5. **Focal Jewel / Glyph**: Either a single crisp optical indicator dot in the upper-left corner with a soft radial white specular glint, or a clean floating white geometric emblem centered on the tile.

### Recipe C: Ceramic Hairline (Light-First Editorial Tool)
*Lineage: `vint-design-core` light-first neutral surfaces (`#FFFFFF` / `#F4F4F2`) with crisp dark ink geometry.*

1. **Base Surface**: Soft porcelain gradient (`#FFFFFF` → `#F6F6F4` → `#ECECE8`) with a subtle `2px` outer hairline border (`rgba(9, 9, 11, 0.10)`) and top inner bevel (`rgba(255, 255, 255, 0.85)`).
2. **Foreground Glyph**: Sharp `#09090B` primary geometry paired with `#5C5C66` or `#C3C3C9` structural hairlines.
3. **Accent Rule**: Exactly one restrained Tailwind macaron fill or solid point (Blue `#2563EB`, Emerald `#059669`, Amber `#D97706`, Rose `#E11D48`, or Violet `#7C3AED`) drawing the eye to the functional focal point.

---

## 3. Lighting, Contrast & Legibility Rules

1. **Consistent Top-Left / Top-Right Key Light**: Pick one light angle (`~135°` or `~215°`) and align surface gradient, rim bevel, and cast shadow consistently.
2. **One-Symbol Rule**: Maximum **1 primary silhouette** + **1 optional micro-accent**. No multi-scene collages, no small UI screenshots, and no body text inside an App Icon.
3. **Dark & Light Dock Parity**:
   - **Graphite Matte** icons MUST include a visible rim bevel (`rgba(255,255,255,0.22+)`) so the silhouette never disappears into a `#050505` dark-mode dock.
   - **Ceramic Hairline** icons MUST include a `1.5–2px` neutral edge stroke (`rgba(9,9,11,0.10+)`) so the plate never bleeds into a `#FFFFFF` light-mode background.
4. **Scoped IDs**: Prefix every `<linearGradient>`, `<radialGradient>`, `<filter>`, and `<clipPath>` `id` with a unique slug (e.g., `id="vint-obs-bg"`), preventing ID collisions if the SVG is inlined alongside other icons.
5. **16px Squint Test**: Before exporting, preview at `1024px`, `128px`, `32px`, and `16px`. If the silhouette turns into an undifferentiated blob at `32px` or `16px`, simplify the geometry or widen negative-space channels until `≥ 44px` on the `1024px` master.
