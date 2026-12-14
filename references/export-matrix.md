# Multi-Platform Icon Export Matrix

`scripts/export-icons.mjs` generates deterministic platform icon bundles from a single `1024×1024` master SVG.

```bash
node scripts/export-icons.mjs <master.svg> --preset <preset> --out <dir>
```

---

## 1. Supported Presets

### `--preset web` (Web App, Favicon & PWA)
| Output File | Dimensions | Purpose |
| :--- | :---: | :--- |
| `favicon.ico` | `16, 32, 48` (multi-image ICO) | Classic browser tab & bookmark fallback |
| `favicon.svg` | Vector (copied master) | Modern crisp SVG favicon |
| `favicon-16x16.png` | `16×16` | Legacy browser tab |
| `favicon-32x32.png` | `32×32` | High-DPI browser tab |
| `apple-touch-icon.png` | `180×180` | iOS / iPadOS Home Screen bookmark |
| `icon-192.png` | `192×192` | Android / PWA manifest |
| `icon-512.png` | `512×512` | PWA splash & install prompt |
| `head-tags.html` | HTML snippet | Ready-to-paste `<link>` tags |

### `--preset macos` (macOS App Bundle)
| Output File | Dimensions | Purpose |
| :--- | :---: | :--- |
| `icon.icns` | `16..1024` (`1x` + `2x` Retina) | Native macOS app icon (via `/usr/bin/iconutil` on macOS) |
| `icon.png` | `1024×1024` | Store / README / archive master |
| `macos/icon_16x16.png` … `icon_512x512@2x.png` | All 10 Apple `.iconset` slots | Retained when `--keep-iconset` is set or when running off macOS |

### `--preset tauri` (Tauri Desktop — macOS, Windows, Linux)
Matches `src-tauri/icons/` layout used in Tauri v1 & v2 desktop apps:
| Output File | Dimensions | Purpose |
| :--- | :---: | :--- |
| `32x32.png` | `32×32` | Linux / small app icon |
| `64x64.png` | `64×64` | Linux / medium app icon |
| `128x128.png` | `128×128` | Standard desktop icon |
| `128x128@2x.png` | `256×256` | Retina desktop icon |
| `icon.png` | `512×512` | Linux high-res / tray master |
| `icon.ico` | `16, 24, 32, 48, 64, 128, 256` | Windows executable & taskbar icon |
| `icon.icns` | Full Apple iconset | macOS `.app` bundle (built on macOS; gracefully skipped with notice elsewhere) |
| `Square30x30Logo.png` … `Square310x310Logo.png` | `30, 44, 71, 89, 107, 142, 150, 284, 310` | Windows Store / MSIX tile logos |
| `StoreLogo.png` | `50×50` | Windows Store badge |

### `--preset ios` (iOS / iPadOS AppIcon)
Exports `ios/AppIcon-1024.png` (`1024×1024` single-size Xcode 14+ universal AppIcon) plus legacy `@1x/@2x/@3x` sizes (`20`, `29`, `40`, `60`, `76`, `83.5` → `20, 29, 40, 58, 60, 76, 80, 87, 120, 152, 167, 180, 1024`) and an `ios/Contents.json` Xcode asset catalog manifest.

### `--preset android` (Android Mipmap Launcher)
Exports `android/mipmap-{mdpi,hdpi,xhdpi,xxhdpi,xxxhdpi}/ic_launcher.png` (`48`, `72`, `96`, `144`, `192`) and `android/playstore-512.png` (`512×512`).

### `--preset all`
Generates `web/`, `macos/`, `tauri/`, `ios/`, and `android/` bundles in one pass plus an `export-manifest.json` summary.

### Custom Sizes (`--sizes`)
Pass `--sizes 16,32,64,128,256,512,1024` to emit flat `<name>-<size>.png` files without platform wrappers.

---

## 2. Rasterizer Toolchain & Graceful Degradation

`scripts/export-icons.mjs` requires **zero npm packages**. It probes local CLI tools in quality/alpha-preservation priority order:

| Priority | Backend | Alpha Transparency | Notes |
| :---: | :--- | :---: | :--- |
| **1** | `rsvg-convert` (`librsvg`) | Full RGBA | Fastest crisp vector rasterizer (`brew install librsvg` / `apt install librsvg2-bin`) |
| **2** | `resvg` | Full RGBA | Rust SVG renderer with accurate gradients & filters |
| **3** | `magick` / `convert` (ImageMagick) | Full RGBA | Widely installed cross-platform CLI |
| **4** | `inkscape` | Full RGBA | High-fidelity SVG renderer |
| **5** | Headless Chrome / Chromium (`<canvas>`) | Full RGBA | Single-launch batch rasterizer with full CSS & SVG filter fidelity |
| **6** | `qlmanage` + `sips` (macOS fallback) | Flattened white | Last-resort macOS fallback; script emits an explicit warning if alpha transparency may be flattened |

### Packaging Tools
- **`.ico`**: Built natively inside `export-icons.mjs` in pure Node.js (PNG-in-ICO format, zero external binaries).
- **`.icns`**: Built via `/usr/bin/iconutil` on macOS. On Linux/Windows, the script writes the complete `icon.iconset/` PNGs and logs a clear skip notice instead of failing the whole export.
- **No rasterizer available**: Exits with code `1` and prints exact install instructions; `--dry-run` always works offline with zero rasterizers to inspect planned outputs.
