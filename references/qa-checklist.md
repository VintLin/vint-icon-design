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

## 2. Contact-Sheet Visual Audit & 3-Question Self-Audit (Gate 3 — Mandatory)

Generate a 3-backdrop + 3-scale QA sheet and inspect the rendered PNG (passing `--strict` is necessary but **not sufficient**):

```bash
node scripts/qa-sheet.mjs path/to/icon.png --out /tmp/icon-qa.png
```

- [ ] **Blind recognition & originality**: Hide the app name—does the silhouette read distinctly in 3 seconds without looking like generic stock clipart, stacked rounded blocks, or another app's cloned base skin?
- [ ] **1–2 element discipline & physical interaction**: At most 1–2 core elements with clear primary-vs-detail hierarchy; if 2 elements exist, they physically interact (overlap/refraction, interlock, or cast light) rather than floating separately.
- [ ] **Polarity, color-science safety & weight/shape contrast**: Near-white/near-black base paired with opposite-polarity foreground; zero same-hue monochrome stacking, zero warm-peach/beige + green/cyan clash, zero colored `acrylic` muddying over tinted bases; pure neutral `ink` (never green/brown-tinted); and clear **heavy + light weight & shape contrast** (1 solid anchor + 1 translucent `frosted-glass`/neutral-stage `acrylic` with distinct geometry, never two identical-weight twin blocks).
- [ ] **Visual restraint**: Zero muddy high-saturation rainbow gradients, zero chunky plastic borders, zero heavy drop-shadow abuse, and zero unmotivated glass/noise.
- [ ] **Subtraction**: Removing any remaining layer or effect would weaken the icon (no filler shapes left).
- [ ] **Apple Squircle & dock parity**: Clean continuous corners (`78px` diagonal on `1024px`) with zero stray pixels on **Magenta (`#FF00FF`)**, crisp separation on both **`#FFFFFF`** and **`#050505`**, and unmistakable silhouette at **`32px` and `16px`**.

---

## 3. Export Bundle Gate

- [ ] `export-icons.mjs` exits `0` for the requested `--preset` (`web`, `macos`, `tauri`, `ios`, `android`, `all`).
- [ ] Exported PNG pixel dimensions match filenames, `.ico` contains multi-size frames, and `.icns` is built cleanly on macOS (or `.iconset/` is retained with an explicit notice off macOS).
