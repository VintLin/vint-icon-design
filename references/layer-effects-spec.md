# Figma-Faithful Universal Layer & Parametric Material Specification (`schemaVersion: "2.0"`)

Every App Icon in `vint-icon-design` is modeled as a **Figma-faithful node tree** (`templates/app-icon.template.json`) clipped by an exact `1024×1024` Apple Continuous Squircle mask. There are **no fixed color presets** and **no default shadows, strokes, or glass effects**.

---

## 0. Parametric Material & OKLCH Palette Mode (Default AI Gate)

To prevent AI-generated icons from slipping into muddy shadows, dark bottom inner shadows, or clashing sRGB hexes, default authoring uses **geometry + `palette` (OKLCH, inspired by `oklch.fyi`) + `material`** (`scripts/material-compiler.mjs`), enforced by `node scripts/verify-icon.mjs --parametric --strict`.

### Root `palette` (OKLCH perceptual ramp)
| Field | Range / Values | Purpose |
| :--- | :--- | :--- |
| `hue` | `0–360` | Primary hue angle; neutral surfaces receive a whisper of `hue` so lighting temperature stays unified |
| `chroma` | `0–0.24` | Gamut-safe perceptual saturation cap (prevents neon sRGB clashes and muddy dark ramps) |
| `surface` | `"light-mist"` \| `"warm-paper"` \| `"tinted-satin"` \| `"dark-anodized"` | Calibrated base surface optical mode |

### Node `material` block (replaces raw hand-written `fills[]`/`strokes[]`/`effects[]`)
| Field | Values / Range | Compiled Optical Behavior |
| :--- | :--- | :--- |
| `type` | `"surface"` \| `"solid"` \| `"frosted-glass"` \| `"acrylic"` \| `"matte"` \| `"inner-glow"` \| `"concave"` | Selects the calibrated optical shader (`concave` renders a soft pressed dimple/indentation under top-left key light via `depth: 0.1–1.0`) |
| `tone` | `"base"` \| `"accent"` \| `"accent-soft"` \| `"accent-deep"` \| `"white"` \| `"ink"` | Maps perceptually from `palette` (`hueShift: -45..45` optional) |
| `frost` | `0.0–1.0` | Calibrated `BACKGROUND_BLUR` + diagonal white→cool specular rim |
| `grain` | `0.0–1.0` | Calibrated `NOISE` capped at `opacity <= 0.085` |
| `innerGlow` | `0.0–1.0` | Calibrated 360° Fresnel + top specular rolloff (**never** dark bottom inner shadows) |
| `elevation` | `"none"` \| `"subtle"` \| `"float"` | Hue-matched soft contact lift (**never** muddy black blur blobs) |

Reserve raw Figma `fills[]` / `strokes[]` / `effects[]` (Sections 1–4 below) strictly for 1:1 replication of an existing Figma document.

---

## 1. Universal Node Schema (1:1 Figma Panel Mapping)

Every node inside `children[]` (nested to any depth) shares the same Figma property model:

| Field | Figma Panel Equivalent | Supported Values |
| :--- | :--- | :--- |
| `id`, `name` | Layer name | Unique slug & human label (also used when exporting Apple `.icon/Assets/*.svg`) |
| `type` | Node type | `"rect"` \| `"squircle"` \| `"ellipse"` \| `"path"` \| `"text"` \| `"group"` |
| `x`, `y`, `width`, `height` | Position & Dimensions | Coordinates in `0..1024` canvas space (for `"path"`, omit or set `0,0,1024,1024` to use raw canvas coordinates) |
| `rotation` | Rotation | Degrees (`0` default) |
| `cornerRadius` | Corner radius | Number (px) or 4-tuple `[tl, tr, br, bl]` (for `"rect"`) |
| `opacity`, `blendMode` | Layer opacity & blend | `0..1`, `"normal"` \| `"multiply"` \| `"screen"` \| `"overlay"` \| `"soft-light"` \| `"plus-lighter"` |
| `clipContent` | Clip content (`group`) | `true` \| `false` |
| `isMask` | Use as mask | `true` clips all following sibling nodes in the same `group` |
| `fills[]` | **Fill** stack | Ordered array (bottom-to-top) of fills rendered simultaneously |
| `strokes[]` | **Stroke** stack | Ordered array of strokes (`align: "inside" \| "center" \| "outside"`) |
| `effects[]` | **Effects** stack | Ordered array of Figma's 5 native effects (defaults to `[]`) |

---

## 2. `fills[]` — Multi-Layer Fill Stack

Just like Figma's Fill panel, a single node can stack multiple fills (e.g., a base gradient + a subtle radial sheen overlay):

```json
"fills": [
  {
    "type": "GRADIENT_LINEAR",
    "angle": 205,
    "stops": [
      { "offset": 0, "color": "#48484D" },
      { "offset": 0.5, "color": "#212125" },
      { "offset": 1, "color": "#0B0B0D" }
    ]
  },
  {
    "type": "GRADIENT_RADIAL",
    "cx": 0.72,
    "cy": 0.16,
    "r": 0.60,
    "opacity": 0.10,
    "blendMode": "screen",
    "stops": [
      { "offset": 0, "color": "#FFFFFF" },
      { "offset": 1, "color": "rgba(255,255,255,0)" }
    ]
  }
]
```

Supported fill types:
- `SOLID`: `{ type, color, opacity?, blendMode? }`
- `GRADIENT_LINEAR`: `{ type, angle, stops: [{ offset: 0..1, color }], opacity?, blendMode? }`
- `GRADIENT_RADIAL`: `{ type, cx, cy, r, stops, opacity?, blendMode? }`
- `GRADIENT_ANGULAR`: `{ type, fromAngle, cx, cy, stops, opacity?, blendMode? }`

---

## 3. `strokes[]` — Precision Inside / Center / Outside Strokes

```json
"strokes": [
  {
    "color": "rgba(0, 0, 0, 0.08)",
    "width": 1.5,
    "align": "inside",
    "opacity": 1
  }
]
```

- `align: "inside"` (Figma default) keeps the stroke strictly inside the shape silhouette so `1024×1024` bounds never clip.
- Supports either `color` (solid) or `gradient` (`GRADIENT_LINEAR` with `angle` and `stops`).

---

## 4. `effects[]` — Figma's 7 Native Optical Effects

| Effect `type` | Parameters | Exact Visual Role |
| :--- | :--- | :--- |
| **`INNER_SHADOW`** | `{ x, y, blur, spread?, color, blendMode? }` | Feathered 360° Fresnel edge curvature, soft top catchlight bevel, and recessed depth—replaces hard borders. |
| **`DROP_SHADOW`** | `{ x, y, blur, spread?, color }` | Physical contact elevation or subtle ambient cast shadow beneath foreground geometry. |
| **`LAYER_BLUR`** | `{ radius }` | Gaussian blur applied to the node itself—essential for soft glowing halos, diffused ambient shadows, and feathered light orbs. |
| **`BACKGROUND_BLUR`** | `{ radius, saturate? }` | Real optical frosted glass (`backdrop-filter: blur(Npx)`) refracting underlying layers. |
| **`PROGRESSIVE_BLUR`** | `{ endRadius, angle?, saturate? }` | Directional blur ramp (`0 → endRadius` along `angle`) via CSS `mask-image`, replicating Figma 2025 Progressive Blur. |
| **`NOISE`** | `{ mode?: "mono"\|"duo"\|"multi", frequency?, octaves?, contrast?, opacity, blendMode?, color1?, color2? }` | Fine tactile surface grain (anodized matte, frosted glass grain, two-tone duo noise, or color film grain)—works on both vector shapes and `BACKGROUND_BLUR` glass layers. |
| **`TEXTURE`** | `{ frequency?, octaves?, scale? }` | Organic surface displacement (`feTurbulence` + `feDisplacementMap`), replicating Figma 2025 Texture roughness. |

---

## 5. Dual Output: Local Render + Apple Icon Composer `.icon/` Package

From a single `.icon.json` tree, `scripts/render-icon.mjs` produces:
1. **`1024×1024` RGBA Master PNG** (`--out icon.png`) — pixel-accurate Chromium render ready for `qa-sheet.mjs` and `export-icons.mjs` (Web / macOS `.icns` / Windows `.ico` / Tauri / iOS / Android).
2. **Apple Icon Composer `.icon/` Bundle** (`--composer App.icon`, optional) — exports clean unmasked base fill + individual foreground `Assets/*.svg` layers + Apple-safe `icon.json`, ready to open directly in Apple's Icon Composer for macOS Tahoe / iOS 26 system Liquid Glass (`Default`, `Dark`, `Clear`, `Tinted`).
