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

### Gate 2 — Modern Icon Design Language (Polarity, Color-Science Safety & Weight/Shape Contrast)
Every parametric icon must honor these **7 core visual language & color-science principles**:

1. **Near-White / Near-Black Base Polarity (底色克制与明暗极性)**:
   - Default base backgrounds sit close to **near-white** (`light-mist`, `warm-paper`, `pastel-tint` at `L ~ 0.986 → 0.952`) or **near-black** (`dark-anodized`, `tinted-satin` at `L ~ 0.38 → 0.11` with at most a subtle undertone). Reserve full-bleed saturated `vivid-gradient` solely for explicit brand-color asks.
   - **Opposite-Polarity & Pure-Chroma Foreground**:
     - On **near-black dark bases** (`dark-anodized` / `tinted-satin`): use pure **`white`**, luminous light pastel tints (**`accent-soft`** / **`accent`**), or colorless **`frosted-glass`** so foreground marks gleam cleanly against obsidian.
     - On **near-white light bases** (`light-mist` / `warm-paper` / `pastel-tint`): use **pure neutral obsidian `ink`** (`#26272B → #0E0F12`—never tainted with green/brown/yellow!) when you need a heavy dark anchor, and keep chromatic **`accent`** in its **luminous clear sweet spot** (Apple emerald, crisp coral-rose, clear cobalt) rather than crushing red/green down to dusty brick/chalkboard tones.

2. **Chromatic Tension & Simultaneous-Contrast Safety Matrix (色相张力与安全搭配矩阵)**:
   - **Never stack same-hue light-on-dark monochrome** (e.g. pale green base + dark green hero → flagged by `SPEC_MONOCHROME_TINT_CLASH`).
   - **Never pair warm peach/beige bases with green/cyan foregrounds** (`warm-paper` or warm `pastel-tint` `baseHue: 10–105` × green/cyan `115–205` → flagged by `SPEC_WARM_BASE_GREEN_CLASH`). Simultaneous contrast turns green sickly/moldy against peach or military/dated against yellow paper.
   - **Safe modern pairings**:
     | Foreground Accent (`hue`) | Best Near-White Base | Best Near-Black Base | Avoid |
     | :--- | :--- | :--- | :--- |
     | **Pure Neutral Ink (`ink`)** | **`light-mist`** or **`warm-paper`** | *(use `white` on dark bases)* | Tinting black ink with green/yellow/orange mud |
     | **Cobalt / Indigo / Violet (`225–305`)** | **`light-mist`** or **`warm-paper`** (clean warm-vs-blue tension) | **`dark-anodized`** or **`tinted-satin` (`baseHue: 240–290`)** | Single-channel `R=00` industrial navy (`#0062AB` / `#00315A`) |
     | **Coral / Rose / Amber (`15–65`)** | Cool **`light-mist`** or cool **`pastel-tint` (`baseHue: 225–245`)** | **`dark-anodized`** or cool **`tinted-satin` (`baseHue: 230–250`)** | Crushing red/orange to dark brick/brown (`#A82D2E` / `#934A00`) |
     | **Green / Mint / Cyan (`135–205`)** | Pure cool **`light-mist`** (zero warm cast) | **`dark-anodized`** or cool **`tinted-satin` (`baseHue: 220–245`)** | Warm peach/beige bases (`warm-paper`, warm `pastel-tint`) & green-on-green |

3. **Alpha-Blending Muddying Law (透明叠色防灰浊定律)**:
   - Translucent colored **`acrylic`** (`0.52–0.70` alpha) blended over an opposite-hue tinted base (e.g. translucent green over warm beige) physically averages into **murky gray-olive** (flagged by `SPEC_TINTED_BASE_ACRYLIC_MUD`).
   - **Rule**: Place translucent colored **`acrylic`** strictly over **pure neutral stages** (`light-mist` or `dark-anodized`). Whenever the base itself carries a hue tint (`warm-paper`, `pastel-tint`, `tinted-satin`), use **colorless `frosted-glass`** for the light/translucent layer so refraction stays crystal clear.

4. **Asymmetric Visual Weight — Heavy + Light (有轻有重 / 实与透配重原则)**:
   - Never pair two heavy opaque shapes side by side (`solid ink` + `solid accent` fight for weight → flagged by `SPEC_DUAL_HEAVY_ELEMENTS`).
   - Always combine **1 Heavy Solid Anchor (`solid` in `ink`/`accent`/`white`) + 1 Light Translucent Counterpart (`frosted-glass`, or neutral-stage translucent `acrylic`)**.

5. **Shape & Scale Contrast (形态反差与比例主次)**:
   - Avoid two identical-size, identical-shape squares/circles offset diagonally—it reads like mechanical copy-paste.
   - Pair contrasting geometric grammars (e.g. **circle × rounded card**, **solid badge × tall vertical glass lens**, or **~65:35 scale asymmetry**) so the primary-vs-secondary hierarchy is instantaneous.

6. **Breathing Room, Optical Centering & Curvature Continuity (留白、光学居中与曲率同构)**:
   - Size the hero assembly to **`56%–66%`** of the `1024×1024` squircle (`~18%–22%` breathing margin); center asymmetrical silhouettes by visual mass (`+2%–4%` optical nudge).
   - Echo the outer Apple Continuous Squircle with concentric inner corner radii (`72–116px` for mid-sized cards), avoiding jarring mixes of sharp `8px` boxes and full pills.

7. **Single Physical Key-Light & 16px First (单一光源与 16px 清晰度优先)**:
   - Every layer obeys one shared top-left key light (`135°–150°`), consistent temperature, and restrained tactile finish (`grain <= 0.45`). Refraction and grain reward `1024px` inspection while crisp silhouette contrast survives at `16px`.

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
