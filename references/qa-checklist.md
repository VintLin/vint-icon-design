# Icon QA Checklist (Binary Pass/Fail Gates)

Run automated validation first, then complete the visual pass/fail checks before delivering any icon or icon bundle.

---

## 1. Automated Gate (Required for Every SVG)

```bash
# Functional / UI icons
node scripts/verify-icon.mjs --type ui --strict path/to/icons/

# App Icon masters
node scripts/verify-icon.mjs --type app --strict path/to/icon.svg
```

- [ ] **Zero errors & zero warnings** under `--strict`.
- [ ] Valid XML with explicit square `viewBox` (`0 0 24 24` for UI icons; `0 0 1024 1024` for App icons).
- [ ] Zero forbidden elements (`<script>`, `<foreignObject>`, `<image>`, `@import`, inline `on*` handlers, external `http(s)://` asset refs).
- [ ] Zero leaked personal absolute paths or credentials.
- [ ] File size within budget (`≤ 12 KB` per UI icon, `≤ 64 KB` per App icon master).

---

## 2. Functional / UI Icon Visual Checks

- [ ] **Safe margin**: All strokes stay cleanly inside `[2, 22]` on the `24×24` canvas (zero edge clipping at `16px` and `24px`).
- [ ] **Consistent stroke grammar**: Same `stroke-width` (`1.75` default or `2` Lucide-compat), `stroke-linecap="round"`, and `stroke-linejoin="round"` across all sibling icons in the set.
- [ ] **Equal optical weight**: Circular, square, vertical, and horizontal icons sit on their matching keylines so none look noticeably larger or heavier in a toolbar row.
- [ ] **Dual-theme parity**: Monochrome icons use `stroke="currentColor"` with zero hardcoded hex colors; duotone/semantic badges remain legible on both `#FFFFFF` and `#050505` backgrounds.
- [ ] **16px clarity**: Parallel strokes remain visually separated at `16×16` with no muddy blobs.

---

## 3. App Icon & Export Bundle Visual Checks

- [ ] **One-symbol clarity**: Recognized in under 1 second without text labels; maximum 1 primary silhouette + 1 optional micro-accent.
- [ ] **Squircle & optical centering**: Foreground mark occupies `~54–64%` of canvas and feels optically balanced (not geometrically off-kilter).
- [ ] **Light & dark dock contrast**: Dark Graphite Matte icons have a visible rim catchlight on `#050505`; Light Ceramic/Acrylic icons have crisp edge definition or ambient shadow on `#FFFFFF`.
- [ ] **16px & 32px squint test**: Exported `16×16` favicon and `32×32` PNG retain their distinct silhouette and primary negative-space cuts.
- [ ] **Complete bundle**: All files required by the selected `--preset` exist, PNG dimensions match filenames, `.ico` contains multi-size frames, and `.icns` is built (when on macOS).
