# Effect Discipline & Anti-Cheapness Rules

Most AI-generated icons look cheap for two reasons: **indiscriminate effect stacking** (heavy dark drop shadows, chunky white strokes, noisy grain) and **arbitrary filler geometry** (cliché 4-point sparkles, decorative rings, cramped metaphors). Follow these rules on every icon.

---

## 1. Zero-Default-Effects Principle

- **Start every layer with `strokes: []` and `effects: []`.**
- Never add a shadow, blur, bevel, or noise "just because the engine supports it." Every effect must solve one specific optical job (e.g., separating a dark squircle from a `#050505` dock, or lifting a translucent card off a white surface).
- If removing an effect makes the icon look cleaner at `64px` and `32px`, **delete the effect**.

---

## 2. How to Avoid Cheap Styling (Per Effect)

### Edge Catchlight: Use Soft `INNER_SHADOW`, Not Chunky Strokes
- **Avoid**: `5–8px` solid or linear white outline strokes around a dark squircle—they read like cheap plastic stickers.
- **Prefer**: Feathered **`INNER_SHADOW`** along the masked base surface:
  - Top catchlight: `{ type: "INNER_SHADOW", x: 0, y: 12, blur: 28, spread: 0, color: "rgba(255, 255, 255, 0.22)" }`
  - Bottom grounding: `{ type: "INNER_SHADOW", x: 0, y: -16, blur: 34, spread: 0, color: "rgba(0, 0, 0, 0.50)" }`
  - If a hairline stroke is needed on a light ceramic icon for `#FFFFFF` background separation, keep it whisper-thin: `width: 1.5–2`, `color: "rgba(0, 0, 0, 0.08)"`, `align: "inside"`.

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
