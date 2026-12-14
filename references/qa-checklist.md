# Icon QA Checklist (Binary Pass/Fail Gates)

Run automated validation and generate the **Light / Dark / Magenta Contact Sheet** before delivering any icon or platform bundle.

---

## 1. Automated Validation Gate

```bash
# Validate layer-stack specs (.icon.json), vector icons (.svg), and rendered masters (.png)
node scripts/verify-icon.mjs --strict <path>
```

- [ ] Exits `0` with **0 errors and 0 warnings** under `--strict`.
- [ ] For `.icon.json`: valid schema, `1024` canvas, valid layer structure, zero personal paths.
- [ ] For rendered App Icon `.png`: exact `1024×1024` RGBA dimensions with transparent corners (`alpha = 0`) when using `apple-squircle`.
- [ ] For `.svg`: valid XML, square `viewBox`, zero forbidden tags (`<script>`, `<foreignObject>`, `<image>`, remote URLs, inline handlers), zero personal paths.

---

## 2. Contact-Sheet Visual Audit (Mandatory for App Icons)

Generate a 3-backdrop + 4-scale QA sheet and inspect the rendered PNG:

```bash
node scripts/qa-sheet.mjs path/to/icon.png --out /tmp/icon-qa.png
```

- [ ] **Apple Squircle silhouette**: Smooth continuous corners (`78px` diagonal inset on `1024px`), zero flat-corner clipping, zero stray pixels outside the mask on the **Magenta (`#FF00FF`)** backdrop.
- [ ] **Light & Dark dock contrast**: Clearly separated from both **`#FFFFFF` (Light)** and **`#050505` (Dark)** panels via rim bevel, subtle edge stroke, or tonal contrast.
- [ ] **Layer & lighting coherence**: Gradient, rim catchlight, drop shadow, glass blur, and specular glint all agree on one consistent key-light direction; noise grain looks tactile rather than muddy.
- [ ] **16px & 32px legibility**: The `32px` and `16px` thumbnails on the scale strip retain an unmistakable silhouette and clean negative-space separation.

---

## 3. Export Bundle Gate

- [ ] `export-icons.mjs` exits `0` for the requested `--preset` (`web`, `macos`, `tauri`, `ios`, `android`, `all`).
- [ ] Exported PNG pixel dimensions match filenames, `.ico` contains multi-size frames, and `.icns` is built cleanly on macOS (or `.iconset/` is retained with an explicit notice off macOS).
