# Apple App Icon Geometry & Specification (`1024×1024`)

Every App Icon authored with `vint-icon-design` follows Apple's continuous superellipse specification—verified pixel-for-pixel against production macOS/Tauri app icons.

---

## 1. Canvas & Full-Bleed Mask Standard

- **Master canvas**: `1024 × 1024` px (`RGBA`, transparent outside the squircle silhouette).
- **Silhouette margins**: **`0 / 0 / 0 / 0` full-bleed** by default (matching Apple Icon Composer, iOS, macOS Sequoia/Tahoe, and Tauri `icon.png` / `icon.icns` masters).
- **Optional macOS inset mode**: Only set `layers.mask.inset: 100` (`824×824` plate inside `1024×1024`) when explicitly exporting a legacy standalone macOS Big Sur–Sonoma `.icns` that carries its own outer dock drop shadow.

---

## 2. Exact Apple Continuous Squircle Curve

Circular `<rect rx="224">` corners produce an abrupt curvature break where straight edges meet the arc. Apple's continuous corner (`cornerRadius ≈ 22.4%`, `cornerSmoothing = 60%`, superellipse exponent `n ≈ 4.4`) has two measurable landmarks on a `1024×1024` canvas:

| Landmark | `1024×1024` Master | `512×512` Export | Ratio |
| :--- | :---: | :---: | :---: |
| **45° diagonal inset from corner** | **`78 px`** | `39 px` | `7.62%` |
| **Straight edge tangent start** | **`296–324 px`** | `148–162 px` | `28.9%–31.6%` |

### Canonical SVG `<path>` (`1024×1024`, fitted to Apple Continuous Squircle)

```xml
<path d="M 324 0 L 700 0 C 834 0 893 25 946 78 C 999 131 1024 190 1024 324 L 1024 700 C 1024 834 999 893 946 946 C 893 999 834 1024 700 1024 L 324 1024 C 190 1024 131 999 78 946 C 25 893 0 834 0 700 L 0 324 C 0 190 25 131 78 78 C 131 25 190 0 324 0 Z" />
```

`scripts/render-icon.mjs` embeds this exact path automatically whenever `layers.mask.shape` is `"apple-squircle"`.

---

## 3. Optical Core, Keylines & 16px Legibility

- **Optical foreground core**: Keep primary marks centered within **`540–660 px`** (`53%–64%` of `1024 px`).
- **Optical vs. geometric centering**: Asymmetric silhouettes (triangles, angled needles, letterforms like `S` or `P`, speech bubbles) should be nudged `8–20 px` toward their lighter side so visual mass feels centered.
- **Minimum primary feature width**: Every defining stroke, bridge, or negative-space cutout must be **`≥ 44 px`** on `1024×1024` (`≥ 4.3%`) so it resolves cleanly at `32×32` and `16×16`.
- **One-symbol clarity**: Maximum **1 primary silhouette** + **1 optional focal accent** (e.g., specular dot or sparkle). Never stack 3+ metaphors or body text inside an App Icon.
- **Dock contrast parity**:
  - Dark surfaces MUST enable `layers.base.rimBevel` so the squircle stays separated from `#050505` dark-mode docks.
  - Light surfaces MUST include a subtle outer hairline stroke (`rgba(0,0,0,0.08–0.12)`) or inner floating plate shadow so the silhouette stays crisp on `#FFFFFF` backgrounds.
