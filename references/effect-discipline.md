# Craft Gates, Effect Discipline & Anti-Cheapness Rules

Most AI-generated icons look cheap for two reasons: **skipping concept abstraction** (jumping straight into generic clipart, multi-piece block stacking, or cloning one dark-tile skin across every app) and **breaking physical/optical unity** (indiscriminate drop shadows, chunky plastic strokes, clashing color temperatures, or flat 2D shapes mixed with 3D materials). Follow these **3 Hard Craft Gates** (adapted from `vint-draw`'s *"Find What Gives It Away"* discipline) on every icon.

---

## 0. The 3 Hard Craft Gates

> *"A part with no real object features is a rounded block, and a row of rounded blocks is nothing in particular."*

### Gate 1 — Concept & Element Abstraction (Zero JSON, Before Drawing)
Before writing any coordinates or `.icon.json`, lock a 4-part abstraction brief:
`Product Verb → 1–2 Core Elements (Primary vs. Secondary) → Physical Interaction → Material & Lighting World`

- **1–2 Elements Max with Primary-vs-Detail Hierarchy**: Build around **1 hero element** that carries the craft detail and at most **1 supporting element** that stays simple. Never assemble fragmented 3+ piece letter/bracket puzzles.
- **Earned Second Element (Physical Interaction Rule)**: When 2 elements appear, they MUST physically interact—via overlap and optical refraction (`BACKGROUND_BLUR`), interlocking geometry, or cast light/shadow. Never float an unmotivated secondary primitive (such as a stray dot) in empty space just to fill the canvas.
- **Anti-Clipart & Silhouette-First**: Judge the raw monochrome silhouette before adding gradients, noise, or glass. Reject Level-1 generic clipart (folded paper, horizontal text lines, generic boxes, lightning bolts, stacked rounded rectangles).
- **Anti-Skin-Cloning**: Never default every new app to the same dark anodized charcoal tile. Derive the base material (cool mist, warm paper, frosted glass, translucent ceramic, brushed/anodized metal, etc.) directly from the product's own metaphor.

### Gate 2 — Unified Optical World, Color Harmony & Contrast Hierarchy
- **Temperature & Chroma Coherence**: Limit each icon to **1 chromatic accent hue + 1 neutral tonal family** sharing one lighting temperature. Never slap 100%-saturation cold digital primaries (e.g. `#2F6BFF`) onto warm low-chroma beige/paper bases, and forbid high-saturation rainbow gradients that turn muddy at the bottom.
- **Contrast Serves Hierarchy**: A secondary element must **never** have higher luminance contrast against the base than the hero element (forbids pitch-black `#000`/`#18181B` accents stealing focus from a colored hero).
- **Single Physical World**: Every layer must obey the same key-light direction and material finish. Never pair a shaded, textured 3D hero with a flat, unlit 2D solid primitive.

### Gate 3 — Mandatory Render & 3-Question Visual Self-Audit (Before Handoff)
Passing `verify-icon.mjs --strict` is necessary but **not sufficient**. Always render `qa-sheet.mjs` and inspect the PNG visually:
1. **Blind recognition**: Hide the app name—does the silhouette read distinctly in 3 seconds without looking like stock clipart or another app's cloned skin?
2. **Optical & color unity**: Same lighting/material world across all layers? Coherent temperature and chroma? Zero plastic rims, heavy black shadows, or contrast-hijacking details?
3. **Subtraction**: Would deleting any remaining layer or effect make the icon cleaner and stronger?

Fix every failing answer before delivering.

---

## 1. Zero-Default-Effects Principle

- **Start every layer with `strokes: []` and `effects: []`.**
- Never add a shadow, blur, bevel, or noise "just because the engine supports it." Every effect must solve one specific optical job (e.g., separating a dark squircle from a `#050505` dock, or refracting an underlying color core through a frosted lens).
- If removing an effect makes the icon look cleaner at `64px` and `32px`, **delete the effect**.

---

## 2. Calibrated Optical Rules (Per Effect)

### Edge Catchlight: 360° Fresnel `INNER_SHADOW` + Top Specular Rolloff (Never Dark Bottom Inner Shadows)
- **Avoid**: `5–8px` solid white outline strokes around a dark squircle (reads like cheap plastic), OR adding a black bottom `INNER_SHADOW` on dark surfaces (kills physical 3D edge bounce light and flattens the icon).
- **Prefer**:
  - **On dark machined/anodized surfaces**: Stack two feathered **`INNER_SHADOW`** layers on the base `squircle` (calibrated to `170–225` top peak, `75–110` bottom bounce, `120–135` side Fresnel):
    1. **360° Fresnel chamfer**: `{ type: "INNER_SHADOW", x: 0, y: 0, blur: 24–28, spread: 2–3, color: "rgba(255, 255, 255, 0.40–0.46)" }` — lights all four edges smoothly on `#050505` dark docks.
    2. **Top directional specular rolloff**: `{ type: "INNER_SHADOW", x: 0, y: 4, blur: 10–14, spread: 1, color: "rgba(255, 255, 255, 0.42–0.48)" }` — adds the sharp top-edge specular peak that falls off over the first `12–16px`.
  - **On light mist/ceramic/paper surfaces**: Never start the top of the gradient at pure `#FFFFFF` (the top edge disappears on light `#FFFFFF` pages). Use a soft off-white ramp (e.g., `#F5F7FA → #E6EAF0`) paired with a subtle `1.5–2px` inside hairline stroke (`rgba(15, 23, 42, 0.07–0.09)`).

### Dynamic Range & Surface Noise (`NOISE`)
- **Surface gradient**: Dark anodized surfaces need a true **~10:1 luminance sweep** (e.g., `#5C5C60 → #28282B → #060607`); narrow grey-on-grey ranges read muddy and flat.
- **Calibrated `NOISE`**:
  - **Light mist/paper/ceramic**: `frequency: 0.85–1.05`, `opacity: 0.035–0.065`, `blendMode: "multiply"` or `"overlay"`.
  - **Dark anodized surfaces**: `frequency: 0.72–0.85`, `contrast: 2.0–2.4`, `opacity: 0.06–0.095`, `blendMode: "overlay"`.
  - **Avoid**: `opacity > 0.10`—heavy noise looks dirty and compresses poorly in PNG/ICO exports. Noise should be felt subconsciously as tactile matte finish, never visible as static.

### Foreground Geometry & Micro Corner Radius
- **Generous scale**: Size bold primary marks to **`58%–68%`** of the `1024` canvas (`590–700px`)—timid undersized glyphs weaken dock presence.
- **Consistent micro-radius (`12–16px`)**: Soften sharp boolean corners with `12–16px` radii and optionally add a `1px` inside stroke (`rgba(36, 36, 36, 0.35–0.45)`) on pure white glyphs so edges stay razor-crisp against bright gradient zones.

### Shadows: Restraint Over Heavy Black Blurs
- **Avoid**: High-opacity black drop shadows (`rgba(0,0,0,0.45+)`) with huge offsets on flat geometric marks, or stacking multiple conflicting shadows.
- **Prefer**:
  - **Flat negative-space / high-contrast marks**: `0` shadow or an ultra-subtle contact lift (`y: 10–14, blur: 16–22, rgba(0,0,0,0.22–0.28)`).
  - **Translucent colored floating tiles**: Replace harsh black shadows with a dedicated **`LAYER_BLUR` halo layer** (`radius: 32–48px`) placed beneath the tile in the tile's own hue at `0.28–0.42` opacity.

### Frosted Glass (`BACKGROUND_BLUR`) & `LAYER_BLUR`
- **Avoid**: Putting a translucent box over a flat monochrome background (nothing to refract) or outlining glass with a thick opaque white border.
- **Prefer**: Overlap `BACKGROUND_BLUR` (`radius: 36–48`, `saturate: 130–150`) over a real underlying chromatic/tonal element so the color bleeds softly through the glass; pair with a `2–2.5px` diagonal gradient specular stroke (`rgba(255,255,255,0.95)` → cool neutral `0.30–0.38`) and verify the glass sheet stays legible at `32px` and `16px`.

---

## 3. Geometry & Metaphor Blacklist

- **No cliché AI filler**: Never drop generic 4-point sparkles, random glowing blobs, or unmotivated floating circles into an icon to "fill space."
- **Consistent corner & stroke language**: Every curved corner and cutout inside the primary symbol must share a clear geometric ratio (e.g., `2:1` or `1:1` stroke-to-gap rhythm) aligned to `45°` or `90°` axes unless a single deliberate diagonal carries the mark's identity.
- **Strict 1–2 element budget**: One focal hero element + at most one physically interacting secondary element. Everything else is noise.
