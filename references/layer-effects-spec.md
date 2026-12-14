# Unified Layer & Effect Stack Specification

An icon is not a flat single-path drawing—it is a **composable stack of geometric layers**, where each layer carries tunable surface, lighting, and optical effects. `vint-icon` intentionally provides **one unified template (`templates/app-icon.template.json`) without hardcoded colors or fixed style presets**: adapt every parameter to the target product's brand identity.

---

## 1. Five-Layer Composition Model

| Order | Layer Key | Role | Tunable Parameters |
| :---: | :--- | :--- | :--- |
| **0** | `mask` | Silhouette clipping container | `shape` (`apple-squircle` \| `rounded-rect` \| `circle` \| `none`), `inset` (`0` full-bleed or `100` legacy macOS inset), `rx` (for `rounded-rect`) |
| **1** | `base` | Surface substrate & edge lighting | `fill` (solid or linear/radial gradient), `sheen` (directional radial light), `noise` (frosted/matte fine grain), `rimBevel` (inner edge catchlight + inner shadow) |
| **2** | `plate` *(optional)* | Midground floating card, capsule, or recessed well | `shape` (`rounded-rect` \| `capsule` \| `circle` \| `squircle`), geometry (`x, y, width, height, rx`), `fill`, `glass` (backdrop blur + border), `shadow`, `innerShadow` |
| **3** | `symbol` | Primary foreground mark (SVG boolean paths or geometric monogram) | `mode` (`svg` \| `text`), `svg` / `text` config, `shadow` (directional drop shadow), `innerShadow` (embossed/debossed depth), `glass` (optional frosted-glass symbol treatment) |
| **4** | `accents[]` *(optional)* | Focal optical highlights & overlays | Array of `glint` (colored indicator dot + radial white specular glow) or `svg` (sparkle, top highlight arc, subtle lens reflection) |

---

## 2. Layer Effect Tuning Reference

### Surface Noise / Matte Grain (`base.noise`)
- Adds tactile anodized/matte paper/metal texture using SVG `<feTurbulence>` + `<feColorMatrix>`.
- **Parameters**:
  - `opacity`: `0.04–0.10` for subtle anodized matte; `0.12–0.18` for brushed/grained metal; `0` for pure smooth glass/ceramic.
  - `frequency`: `0.65–1.1` (higher = finer grain).
  - `blendMode`: `"overlay"` or `"soft-light"`.

### Inner Bevel & Rim Catchlight (`base.rimBevel`)
- Simulates physical machined edge catchlight so dark icons remain crisp on dark docks and light icons gain tactile depth.
- **Parameters**: `width` (`4–8px` on `1024`), `topColor` (brighter top catchlight), `bottomColor` (softer bottom falloff), `innerShadow` (CSS inset shadow stack).

### Frosted Glass / Glassmorphism (`plate.glass` or `symbol.glass`)
- Renders real optical blur over underlying layers via Chromium `backdrop-filter: blur(Npx) saturate(S%)`.
- **Parameters**:
  - `blur`: `18–36` px on `1024` canvas.
  - `saturate`: `120–160` (%).
  - `borderColor` & `borderWidth`: `1.5–4 px` translucent specular edge (`rgba(255,255,255,0.45–0.80)`) to catch light along the glass rim.
- **Tip**: Place a high-contrast background element (gradient, light orb, or shape) behind the glass layer so the `backdrop-filter` blur has visible luminance variation to refract.

### Drop Shadow & Colored Ambient Glow (`plate.shadow` / `symbol.shadow`)
- **Neutral cast shadow**: Slight directional offset (`dx: 8–14, dy: 14–22, blur: 16–28`) aligned with the base gradient's key light direction.
- **Colored ambient glow** (for translucent tinted tiles): Larger blur (`blur: 40–64`), tinted to the tile's hue at `0.28–0.38` opacity.

### Specular Glint (`accents[].type = "glint"`)
- Places a crisp optical focal dot (`r: 20–36`) paired with a soft radial white specular flare (`glowRadius: 44–64`), anchoring hardware-inspired minimalism without clutter.

---

## 3. Construction Discipline (How to Make a Set Feel Designed)

Color alone never makes an icon feel designed. Before editing layer parameters, lock four construction decisions:

1. **Consistent Key-Light Direction**: Base gradient, rim bevel, and drop shadows must agree on one light angle (e.g., top-right `205°` or top-left `135°`). Never pair a top-left gradient with a shadow cast upward.
2. **Visual Weight Hierarchy**: `Visual weight ≈ value contrast × area × saturation`. The primary symbol must remain the unmistakable focal point; background sheen, noise, and accents stay subordinate in weight.
3. **Shared Sub-Shapes & Brand Motif**: When creating a family of icons for one product, reuse identical corner ratios, stroke/gap rhythm, and optionally one recurring **motif** (e.g., a corner specular dot, a 4-point star, or a signature angled cutout).
4. **Adapt & Freeze**: For an existing project, extract its real colors, typography, and geometry first, configure `templates/app-icon.template.json`, and save that project's `.icon.json` beside its source assets so future iterations stay consistent.
