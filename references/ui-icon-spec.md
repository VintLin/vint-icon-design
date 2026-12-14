# Functional & UI Icon Specification (`24×24` Grid)

This specification defines functional interface icons (toolbars, navigation, action buttons, status markers) and semantic file-type badges so every icon in an application feels drawn by one hand.

---

## 1. Master Grid, Padding & Optical Keylines

Author all functional UI icons on **`viewBox="0 0 24 24"`** (`width="24" height="24"`).

- **Outer canvas**: `24×24`
- **Safe margin (padding)**: `2px` on all four sides (`x ∈ [2, 22]`, `y ∈ [2, 22]`)
- **Live drawing area**: `20×20`
- **No edge clipping**: Remember strokes straddle the centerline by `stroke-width / 2` (`0.875px` for `1.75px` stroke, `1px` for `2px` stroke). Keep path coordinates within `[3, 21]` for closed outer shapes so the rendered stroke stays strictly inside `[2, 22]`.

### Four Optical Keyline Shapes (Equal Visual Mass)

Do not stretch every icon to `20×20`; match its silhouette to its optical keyline so circles, squares, and rectangles share equal perceived weight:

| Keyline Shape | Centerline Bounds (`stroke-width="1.75–2"`) | Visual Footprints | Typical Icons |
| :--- | :--- | :--- | :--- |
| **Circle** | `cx="12" cy="12" r="9"` | `20×20` outer | Globe, clock, info, user-circle, record |
| **Square** | `x="3.5" y="3.5" width="17" height="17" rx="2"` | `19×19` outer | App grid, stop, checkbox, frame |
| **Vertical Rect** | `x="4.5" y="2.5" width="15" height="19" rx="2"` | `17×21` outer | Document, phone, bookmark, file |
| **Horizontal Rect** | `x="2.5" y="4.5" width="19" height="15" rx="2"` | `21×17` outer | Mail, folder, terminal, monitor |

---

## 2. Stroke, Cap, Join & Coordinate Discipline

| Property | Canonical Value | Notes |
| :--- | :--- | :--- |
| **`stroke-width`** | **`1.75`** *(Vint default)* | Use **`2`** when authoring drop-in companions for an existing Lucide icon set; use **`1.5`** for compact `16×16` micro-UI icons. Keep one weight consistent across an entire set. |
| **`stroke-linecap`** | **`round`** | Softens endpoints and pairs cleanly with `Inter` 400/500 UI typography. |
| **`stroke-linejoin`** | **`round`** | Eliminates spiky miters on acute angles (chevrons, lightning, code brackets). |
| **Outer corner radius** | `rx="2"` | Applied to primary containers (cards, files, windows, folders). |
| **Inner corner radius** | `rx="1"` | Applied to nested elements (buttons inside a window, inner tabs). |
| **Minimum gap** | **`≥ 2px`** | Centerline-to-centerline clearance between parallel strokes (`≥ 3.75px` center-to-center at `1.75px` stroke) so strokes stay separated at `16px`. |
| **Coordinate snapping** | Integer or `.5` grid | Keep straight segments on exact `0.5` or `1.0` increments; limit curved path values to at most 2 decimal places. |

### Canonical Monochrome UI Icon Template

```xml
<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"
     fill="none" stroke="currentColor" stroke-width="1.75"
     stroke-linecap="round" stroke-linejoin="round">
  <!-- Geometry inside [2, 22] live area -->
  <rect x="3.5" y="4.5" width="17" height="15" rx="2" />
  <path d="M8 10l3 2.5L8 15" />
  <path d="M13 15h3" />
</svg>
```

---

## 3. Theme Adaptation & Color Modes

### Mode 1: Monochrome Stroke (`currentColor` — Default)
- Always set `fill="none" stroke="currentColor"` on the root `<svg>`.
- **Zero hardcoded hex colors** inside monochrome UI icons. Color is controlled by the host UI's text/icon token (`--ink`, `--body`, `--muted`, or active accent), guaranteeing instant Light and Dark mode adaptation.
- Use small solid dots (`<circle r="0.9" fill="currentColor" stroke="none"/>`) sparingly for punctuation/status points (e.g., exclamation dot, ellipsis).

### Mode 2: Tactile Duotone (Secondary Depth)
- Keep the exact same `currentColor` stroke skeleton on top.
- Place a single closed background accent shape underneath using `fill="currentColor" fill-opacity="0.14" stroke="none"`.
- Works identically in Light and Dark mode without introducing hardcoded colors.

### Mode 3: Semantic File & Entity Badges
For file trees, document lists, and folder browsers where color speeds recognition:
- Use restrained fills from `references/design-tokens.json` (`blue` for code/docs, `amber` for folders/archives, `rose` for PDF/media alerts, `emerald` for images/sheets, `violet` for audio/AI) paired with crisp high-contrast interior glyphs (`#FFFFFF` on solid fills or `--<accent>-text` on tinted fills).
- If the SVG is displayed standalone (e.g., in README or asset browser), define CSS variables with `@media (prefers-color-scheme: dark)` so both themes remain legible.

---

## 4. Semantic Icon Manifest Pattern

In multi-screen apps, decouple **product semantics** from **raw icon filenames** with a single `icon-manifest.json` so every view uses one consistent icon for each concept:

```json
{
  "semantic": {
    "taskWorkspace": "check-check.svg",
    "createEntity": "square-plus.svg",
    "undo": "undo-2.svg"
  },
  "views": {
    "builtin": {
      "inbox": "inbox.svg",
      "waiting": "timer.svg",
      "someday": "lightbulb.svg"
    }
  },
  "files": {
    "folder": "folder.svg",
    "code": "file-code.svg",
    "pdf": "file-pdf.svg",
    "image": "file-image.svg"
  }
}
```

Rules:
- One concept maps to one icon across the entire app (never use both a clock and an hourglass for "waiting").
- Never mix icons from incompatible stroke weights (`1.5px` + `2px`) or cap styles (`butt` + `round`) inside the same toolbar or sidebar.
