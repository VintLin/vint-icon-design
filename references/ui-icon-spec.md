# Functional & UI Icon Specification (`24×24` Grid)

## 1. Clear Scope Boundary (Library First)

- **Standard utility buttons (`16–24px`)**: Prefer an established vector library (e.g., Lucide, Phosphor, SF Symbols) paired with a semantic `icon-manifest.json` so common actions (`search`, `settings`, `close`, `copy`) stay zero-maintenance.
- **When to use `vint-icon-design` for UI icons**: Use `templates/ui-icon.template.json` when authoring **custom domain metaphors**, **branded product actions**, or **layered semantic file/entity badges** that standard libraries do not provide.

---

## 2. Master Grid & Optical Keylines (`24×24`)

Author custom UI icons on **`viewBox="0 0 24 24"`** (`2px` safe padding → `20×20` live area). Match each icon's silhouette to one of four optical keylines so circles, squares, and rectangles share equal perceived mass:

| Keyline Shape | Centerline Bounds (`stroke-width: 1.75–2`) | Typical Icons |
| :--- | :--- | :--- |
| **Circle** | `cx="12" cy="12" r="9"` | Status orb, clock, globe, target |
| **Square** | `x="3.5" y="3.5" width="17" height="17" rx="2"` | Frame, layers container, checkbox |
| **Vertical Rect** | `x="4.5" y="2.5" width="15" height="19" rx="2"` | Document, file badge, bookmark |
| **Horizontal Rect** | `x="2.5" y="4.5" width="19" height="15" rx="2"` | Folder, terminal, media card |

---

## 3. Stroke, Layering & Theme Adaptation

- **Stroke grammar**: Keep one consistent weight across a set (`1.75` default; `2` when matching Lucide; `1.5` for compact `16px` micro-UI), with `stroke-linecap="round"` and `stroke-linejoin="round"`.
- **Pixel snapping & minimum gap**: Align straight segments to `0.5` or `1.0` increments; maintain `≥ 2px` visual clearance between parallel strokes so they stay crisp at `16×16`.
- **Two UI layer modes**:
  1. **Monochrome Stroke (`currentColor`)**: Root `<svg fill="none" stroke="currentColor">` with zero hardcoded hex colors—automatically adapts to any Light or Dark UI theme.
  2. **Layered Duotone / Semantic Badge**: Keep the crisp `currentColor` (or semantic ink) stroke on top and place a single subordinate translucent backplate (`fill-opacity="0.14–0.20"`) beneath it. Never let the accent fill overpower the primary stroke.

---

## 4. Semantic Icon Manifest Pattern

Decouple product semantics from raw filenames with one `icon-manifest.json`:

```json
{
  "semantic": {
    "workspace": "layers.svg",
    "create": "square-plus.svg",
    "undo": "undo-2.svg"
  },
  "files": {
    "folder": "folder.svg",
    "code": "file-code.svg",
    "pdf": "file-pdf.svg"
  }
}
```
