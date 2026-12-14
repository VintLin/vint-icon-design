# Craft Gates, Effect Discipline & Anti-Cheapness Rules

Most AI-generated icons look cheap for two reasons: **generic clipart / rounded-block stacking** (relying on gradients or glass to disguise a weak silhouette) and **indiscriminate effect stacking** (heavy dark drop shadows, chunky plastic strokes, muddy rainbow gradients). Follow these **3 Hard Craft Gates** (adapted from `vint-draw`'s Hairline discipline) on every icon.

---

## 0. The 3 Hard Craft Gates

> *"A part with no real object features is a rounded block, and a row of rounded blocks is nothing in particular."*

1. **Gate 1 — 3-Second Blind Concept Check & Anti-Clipart (before writing JSON)**:
   - Write a 1-line brief: `Subject → Signature Form → 2–3 Unmistakable Features`.
   - **Silhouette-First Rule**: Judge the raw monochrome silhouette before adding any gradient, noise, or glass. If hiding the app name leaves only a generic folded page, horizontal text bars, a plain box, a lightning bolt, or 2–3 stacked rounded rectangles, **reject and redesign**—effects never rescue weak clipart.
2. **Gate 2 — Single Focal Accent, Clarity Budget & Shared Geometry**:
   - **Calm neutral or single airy tint**: Prefer anodized monochrome (`#5C5C60 → #060607`) or clean light surfaces with at most one restrained hue. **Forbid high-saturation rainbow gradients** that turn muddy brown, dark maroon, or swamp green at the bottom.
   - **Clarity budget**: `1` primary silhouette (`≤ 3–5` clean primitives) + at most `1` intentional micro-accent (e.g., an optical dot). Lock shared corner radii and gap ratios across all parts.
3. **Gate 3 — Mandatory Render & 3-Question Visual Self-Audit (before handoff)**:
   - Passing `verify-icon.mjs --strict` is necessary but **not sufficient**. Always render `qa-sheet.mjs` and answer:
     1. *Blind recognition*: Hide the name—is the mark memorable and distinct from stock icons in 3 seconds?
     2. *Visual restraint*: Any glossy jelly gradient, hard plastic rim, heavy shadow, or forced glass?
     3. *Subtraction*: Would deleting any layer or effect make the icon stronger?
   - Fix every "no" before delivering.

---

## 1. Zero-Default-Effects Principle

- **Start every layer with `strokes: []` and `effects: []`.**
- Never add a shadow, blur, bevel, or noise "just because the engine supports it." Every effect must solve one specific optical job (e.g., separating a dark squircle from a `#050505` dock, or lifting a translucent card off a white surface).
- If removing an effect makes the icon look cleaner at `64px` and `32px`, **delete the effect**.

---

## 2. How to Avoid Cheap Styling (Per Effect)

### Edge Catchlight: 360° Fresnel `INNER_SHADOW` + Top Specular Rolloff (Never Dark Bottom Inner Shadows)
- **Avoid**: `5–8px` solid white outline strokes around a dark squircle (reads like cheap plastic), OR adding a black bottom `INNER_SHADOW` on dark surfaces (kills physical 3D edge bounce light and flattens the icon).
- **Prefer**: Stack two feathered **`INNER_SHADOW`** layers on the base `squircle` to match real machined/glass edge optics (calibrated to `170–225` top peak, `75–110` bottom bounce, `120–135` side Fresnel):
  1. **360° Fresnel chamfer**: `{ type: "INNER_SHADOW", x: 0, y: 0, blur: 24–28, spread: 2–3, color: "rgba(255, 255, 255, 0.40–0.46)" }` — lights all four edges smoothly, creating genuine physical thickness on `#050505` dark docks.
  2. **Top directional specular rolloff**: `{ type: "INNER_SHADOW", x: 0, y: 4, blur: 10–14, spread: 1, color: "rgba(255, 255, 255, 0.42–0.48)" }` — adds the sharp top-edge specular peak that falls off cleanly over the first `12–16px`.
  - On light ceramic/white icons, pair a soft white 360° `INNER_SHADOW` with a whisper-thin `1.5px` inside stroke (`rgba(9, 9, 11, 0.06–0.08)`).

### Dynamic Range & Surface Noise (`NOISE`)
- **Surface gradient**: Dark anodized surfaces need a true **~10:1 luminance sweep** (e.g., `#5C5C60 → #28282B → #060607`); narrow grey-on-grey ranges read muddy and flat.
- **Calibrated `NOISE`**: Set `frequency: 0.72–0.85`, `contrast: 2.0–2.4`, `opacity: 0.08–0.11`, `blendMode: "overlay"` on dark surfaces (`opacity: 0.05–0.06`, `multiply` on light ceramic) to hit tactile micro-grain without dirty static.

### Foreground Geometry & Micro Corner Radius
- **Generous scale**: Size bold primary marks to **`60%–68%`** of the `1024` canvas (`615–700px`)—timid undersized glyphs weaken dock presence.
- **Consistent micro-radius (`12–16px`)**: Soften sharp boolean corners with `12–16px` radii and optionally add a `1px` inside stroke (`rgba(36, 36, 36, 0.35–0.45)`) on pure white glyphs so edges stay razor-crisp against bright gradient zones.

### Shadows: Restraint Over Heavy Black Blurs
- **Avoid**: High-opacity black drop shadows (`rgba(0,0,0,0.45+)`) with huge offsets on flat geometric marks, or stacking multiple conflicting shadows.
- **Prefer**:
  - **Flat negative-space / high-contrast marks**: `0` shadow or an ultra-subtle contact lift (`y: 10–14, blur: 16–22, rgba(0,0,0,0.22–0.28)`).
  - **Translucent colored floating tiles**: Replace harsh CSS box-shadows with a dedicated **`LAYER_BLUR` halo layer** (`radius: 32–48px`) placed beneath the tile in the tile's own hue at `0.32–0.45` opacity. That produces the feathered optical diffusion seen in native Apple/Figma glass cards.

### Frosted Glass (`BACKGROUND_BLUR`) & `LAYER_BLUR`
- **Avoid**: Putting a translucent box over a flat monochrome background (there is nothing to refract) or outlining glass with a thick opaque white border.
- **Prefer**: Pair `BACKGROUND_BLUR` with real underlying tonal shapes, use a hairline specular rim (`1–2px`, `rgba(255,255,255,0.35–0.55)`) or soft `INNER_SHADOW`, and test at `32px` to verify the silhouette never turns muddy.

### Surface Noise (`NOISE`)
- **Avoid**: `opacity > 0.08`—heavy noise looks dirty and compresses poorly in PNG/ICO exports.
- **Prefer**: `opacity: 0.03–0.055`, `frequency: 0.85–1.1`, `blendMode: "overlay"` or `"soft-light"`—felt subconsciously as tactile matte finish, never visible as static.

---

## 3. Geometry & Metaphor Blacklist

- **No cliché AI filler**: Never drop generic 4-point sparkles, random glowing blobs, or unrelated circles into an icon to "fill space."
- **Consistent corner & stroke language**: Every curved corner and cutout inside the primary symbol must share a clear geometric ratio (e.g., `2:1` or `1:1` stroke-to-gap rhythm) aligned to `45°` or `90°` axes unless a single deliberate diagonal carries the mark's identity.
- **Single focal point**: One bold silhouette (`52%–64%` of canvas) + at most one tiny intentional accent (like a hardware indicator dot). Everything else is noise.
