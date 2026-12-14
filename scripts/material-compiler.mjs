/**
 * OKLCH perceptual palette generator (inspired by oklch.fyi) & parametric material compiler.
 *
 * Lets icons be authored strictly via geometry + bounded optical material parameters
 * (`surface`, `solid`, `frosted-glass`, `acrylic`, `matte`, `inner-glow`) so AI agents
 * cannot hand-write muddy dark bottom inner shadows, dirty black blur blobs, or clashing hexes.
 */

export const VALID_SURFACE_MODES = new Set([
  "light-mist",
  "warm-paper",
  "tinted-satin",
  "dark-anodized",
]);

export const VALID_MATERIAL_TYPES = new Set([
  "surface",
  "solid",
  "frosted-glass",
  "acrylic",
  "matte",
  "inner-glow",
  "concave",
]);

export const VALID_MATERIAL_TONES = new Set([
  "base",
  "accent",
  "accent-soft",
  "accent-deep",
  "white",
  "ink",
]);

export const VALID_ELEVATIONS = new Set(["none", "subtle", "float"]);

function clamp(v, min, max) {
  return Math.min(max, Math.max(min, v));
}

function normalizeHue(h) {
  const n = Number(h);
  if (!Number.isFinite(n)) return 240;
  return ((n % 360) + 360) % 360;
}

function oklchToLinearSrgb(L, C, H) {
  const hRad = (H * Math.PI) / 180;
  const a = C * Math.cos(hRad);
  const b = C * Math.sin(hRad);

  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.291485548 * b;

  const l = l_ * l_ * l_;
  const m = m_ * m_ * m_;
  const s = s_ * s_ * s_;

  return {
    r: 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    g: -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    b: -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  };
}

function inGamut({ r, g, b }) {
  return r >= -1e-4 && r <= 1.0001 && g >= -1e-4 && g <= 1.0001 && b >= -1e-4 && b <= 1.0001;
}

function linearToSrgbByte(c) {
  const clamped = clamp(c, 0, 1);
  const enc = clamped <= 0.0031308 ? 12.92 * clamped : 1.055 * Math.pow(clamped, 1 / 2.4) - 0.055;
  return Math.round(clamp(enc, 0, 1) * 255);
}

/**
 * Convert OKLCH (L in 0..1, C >= 0, H in 0..360) to gamut-mapped sRGB hex or rgba().
 * Preserves perceptual lightness and hue by gently reducing chroma if out of sRGB gamut.
 */
export function oklchToColor(L, C, H, alpha = 1) {
  const lc = clamp(L, 0, 1);
  const h = normalizeHue(H);
  let c = Math.max(0, C);

  let rgb = oklchToLinearSrgb(lc, c, h);
  if (!inGamut(rgb) && c > 0) {
    let lo = 0;
    let hi = c;
    for (let i = 0; i < 16; i++) {
      const mid = (lo + hi) / 2;
      const test = oklchToLinearSrgb(lc, mid, h);
      if (inGamut(test)) {
        lo = mid;
        rgb = test;
      } else {
        hi = mid;
      }
    }
  }

  const r = linearToSrgbByte(rgb.r);
  const g = linearToSrgbByte(rgb.g);
  const b = linearToSrgbByte(rgb.b);

  if (alpha < 0.999) {
    return `rgba(${r}, ${g}, ${b}, ${Number(clamp(alpha, 0, 1).toFixed(3))})`;
  }
  return `#${r.toString(16).padStart(2, "0")}${g.toString(16).padStart(2, "0")}${b.toString(16).padStart(2, "0")}`.toUpperCase();
}

/**
 * Derive a unified, temperature-coherent OKLCH palette from { hue, chroma, surface }.
 */
export function deriveOklchPalette(paletteSpec = {}) {
  const hue = normalizeHue(paletteSpec.hue ?? 240);
  const chroma = clamp(Number(paletteSpec.chroma ?? 0.16), 0, 0.24);
  const surface = VALID_SURFACE_MODES.has(paletteSpec.surface) ? paletteSpec.surface : "light-mist";

  const isDarkBase = surface === "dark-anodized" || surface === "tinted-satin";

  let baseStops;
  let baseStroke = null;
  if (surface === "light-mist") {
    baseStops = [
      { offset: 0, color: oklchToColor(0.978, 0.002, 250) },
      { offset: 1, color: oklchToColor(0.942, 0.004, 250) },
    ];
    baseStroke = { color: oklchToColor(0.28, 0.01, 250, 0.08), width: 2, align: "inside" };
  } else if (surface === "warm-paper") {
    baseStops = [
      { offset: 0, color: oklchToColor(0.976, 0.006, 80) },
      { offset: 1, color: oklchToColor(0.940, 0.010, 80) },
    ];
    baseStroke = { color: oklchToColor(0.32, 0.015, 80, 0.08), width: 2, align: "inside" };
  } else if (surface === "tinted-satin") {
    baseStops = [
      { offset: 0, color: oklchToColor(0.62, chroma * 0.95, hue) },
      { offset: 0.48, color: oklchToColor(0.49, chroma, hue) },
      { offset: 1, color: oklchToColor(0.31, chroma * 0.72, hue) },
    ];
  } else {
    // dark-anodized: calibrated ~10:1 luminance sweep tinted subtly with hue
    baseStops = [
      { offset: 0, color: oklchToColor(0.44, Math.min(0.012, chroma * 0.08), hue) },
      { offset: 0.45, color: oklchToColor(0.26, Math.min(0.01, chroma * 0.06), hue) },
      { offset: 1, color: oklchToColor(0.11, Math.min(0.008, chroma * 0.05), hue) },
    ];
  }

  return {
    hue,
    chroma,
    surface,
    isDarkBase,
    baseStops,
    baseStroke,
  };
}

function toneGradientStops(tone, palette, hueShift = 0) {
  const h = normalizeHue(palette.hue + clamp(Number(hueShift || 0), -45, 45));
  const c = palette.chroma;

  if (tone === "base") return palette.baseStops;
  if (tone === "white") {
    return [
      { offset: 0, color: oklchToColor(0.996, 0.003, h) },
      { offset: 1, color: oklchToColor(0.958, 0.012, h) },
    ];
  }
  if (tone === "ink") {
    return [
      { offset: 0, color: oklchToColor(0.30, Math.min(0.02, c * 0.14), h) },
      { offset: 1, color: oklchToColor(0.18, Math.min(0.015, c * 0.1), h) },
    ];
  }
  if (tone === "accent-soft") {
    return [
      { offset: 0, color: oklchToColor(0.81, c * 0.58, h) },
      { offset: 1, color: oklchToColor(0.73, c * 0.68, h) },
    ];
  }
  if (tone === "accent-deep") {
    return [
      { offset: 0, color: oklchToColor(0.50, c * 0.85, h) },
      { offset: 1, color: oklchToColor(0.37, c * 0.72, h) },
    ];
  }
  // default: "accent"
  return [
    { offset: 0, color: oklchToColor(0.64, c * 0.96, h) },
    { offset: 1, color: oklchToColor(0.50, c, h) },
  ];
}

function buildElevationShadow(elevation, palette, tone, hueShift = 0) {
  if (!elevation || elevation === "none") return null;
  const h = normalizeHue(palette.hue + clamp(Number(hueShift || 0), -45, 45));
  const isAccent = tone === "accent" || tone === "accent-soft" || tone === "accent-deep";
  const shadowColor = palette.isDarkBase
    ? oklchToColor(0.14, palette.chroma * 0.45, h, elevation === "float" ? 0.30 : 0.22)
    : isAccent
      ? oklchToColor(0.45, palette.chroma * 0.75, h, elevation === "float" ? 0.24 : 0.16)
      : oklchToColor(0.28, 0.02, h, elevation === "float" ? 0.14 : 0.09);

  if (elevation === "subtle") {
    return { type: "DROP_SHADOW", x: 0, y: 12, blur: 24, color: shadowColor };
  }
  return { type: "DROP_SHADOW", x: 4, y: 20, blur: 38, color: shadowColor };
}

function compileNodeMaterial(node, palette) {
  const mat = node.material;
  if (!mat || typeof mat !== "object") {
    if (Array.isArray(node.children)) {
      return { ...node, children: node.children.map((c) => compileNodeMaterial(c, palette)) };
    }
    return node;
  }

  const type = VALID_MATERIAL_TYPES.has(mat.type) ? mat.type : "solid";
  const tone = VALID_MATERIAL_TONES.has(mat.tone) ? mat.tone : type === "surface" ? "base" : "accent";
  const hueShift = Number(mat.hueShift || 0);
  const h = normalizeHue(palette.hue + clamp(hueShift, -45, 45));
  const frost = clamp(Number(mat.frost ?? (type === "frosted-glass" ? 0.8 : type === "acrylic" ? 0.45 : 0)), 0, 1);
  const grain = clamp(Number(mat.grain ?? (type === "matte" ? 0.6 : type === "surface" ? 0.45 : 0)), 0, 1);
  const innerGlow = clamp(Number(mat.innerGlow ?? (type === "inner-glow" ? 0.85 : type === "surface" && palette.isDarkBase ? 0.85 : 0)), 0, 1);
  const elevation = VALID_ELEVATIONS.has(mat.elevation) ? mat.elevation : "none";
  const angle = Number(mat.angle ?? (type === "surface" ? 185 : 150));

  const fills = [];
  const strokes = [];
  const effects = [];

  if (type === "surface") {
    fills.push({ type: "GRADIENT_LINEAR", angle, stops: palette.baseStops });
    if (palette.baseStroke) strokes.push(palette.baseStroke);
    if (grain > 0.01) {
      effects.push({
        type: "NOISE",
        mode: "mono",
        frequency: palette.isDarkBase ? 0.8 : 0.9,
        octaves: 3,
        contrast: palette.isDarkBase ? 2.0 : 1.6,
        opacity: Number((palette.isDarkBase ? 0.03 + grain * 0.055 : 0.02 + grain * 0.04).toFixed(3)),
        blendMode: palette.isDarkBase ? "overlay" : "multiply",
      });
    }
    if (innerGlow > 0.01) {
      if (palette.isDarkBase) {
        effects.push(
          { type: "INNER_SHADOW", x: 0, y: 0, blur: 26, spread: 3, color: `rgba(255, 255, 255, ${(0.18 + innerGlow * 0.24).toFixed(3)})` },
          { type: "INNER_SHADOW", x: 0, y: 4, blur: 12, spread: 1, color: `rgba(255, 255, 255, ${(0.20 + innerGlow * 0.26).toFixed(3)})` },
        );
      } else {
        effects.push(
          { type: "INNER_SHADOW", x: 0, y: 3, blur: 12, color: `rgba(255, 255, 255, ${(0.55 + innerGlow * 0.35).toFixed(3)})` },
        );
      }
    }
  } else if (type === "frosted-glass") {
    const topAlpha = palette.isDarkBase ? 0.36 + (1 - frost) * 0.14 : 0.62 + (1 - frost) * 0.12;
    const botAlpha = palette.isDarkBase ? 0.14 + (1 - frost) * 0.08 : 0.36 + (1 - frost) * 0.10;
    fills.push({
      type: "GRADIENT_LINEAR",
      angle: 145,
      stops: [
        { offset: 0, color: oklchToColor(0.99, 0.004, h, topAlpha) },
        { offset: 1, color: oklchToColor(0.94, 0.012, h, botAlpha) },
      ],
    });
    strokes.push({
      width: 2.5,
      align: "inside",
      gradient: {
        type: "GRADIENT_LINEAR",
        angle: 140,
        stops: [
          { offset: 0, color: "rgba(255, 255, 255, 0.94)" },
          {
            offset: 1,
            color: palette.isDarkBase
              ? "rgba(255, 255, 255, 0.26)"
              : oklchToColor(0.55, 0.02, h, 0.34),
          },
        ],
      },
    });
    effects.push({
      type: "BACKGROUND_BLUR",
      radius: Math.round(18 + frost * 30),
      saturate: Math.round(125 + frost * 25),
    });
    if (grain > 0.01) {
      effects.push({
        type: "NOISE",
        mode: "mono",
        frequency: 0.92,
        octaves: 3,
        contrast: 1.7,
        opacity: Number((0.025 + grain * 0.035).toFixed(3)),
        blendMode: "overlay",
      });
    }
    effects.push({
      type: "INNER_SHADOW",
      x: 0,
      y: 4,
      blur: 14,
      color: palette.isDarkBase ? "rgba(255, 255, 255, 0.45)" : "rgba(255, 255, 255, 0.88)",
    });
  } else if (type === "acrylic") {
    const stops = toneGradientStops(tone, palette, hueShift);
    fills.push({
      type: "GRADIENT_LINEAR",
      angle,
      stops: [
        { offset: 0, color: oklchToColor(0.76, palette.chroma * 0.72, h, 0.84) },
        { offset: 1, color: oklchToColor(0.66, palette.chroma * 0.82, h, 0.92) },
      ],
    });
    // Use tone stops if tone is white/ink
    if (tone === "white" || tone === "ink") fills[0].stops = stops;
    strokes.push({
      width: 2.5,
      align: "inside",
      gradient: {
        type: "GRADIENT_LINEAR",
        angle: 140,
        stops: [
          { offset: 0, color: "rgba(255, 255, 255, 0.78)" },
          { offset: 1, color: "rgba(255, 255, 255, 0.18)" },
        ],
      },
    });
    if (frost > 0.05) {
      effects.push({ type: "BACKGROUND_BLUR", radius: Math.round(12 + frost * 20), saturate: 130 });
    }
    effects.push({
      type: "INNER_SHADOW",
      x: 0,
      y: 4,
      blur: 16,
      color: "rgba(255, 255, 255, 0.42)",
    });
  } else if (type === "concave") {
    // Tactile pressed dimple / concave indentation under top-left key light:
    // top-left inner wall sits in soft hue-tinted shade, bottom-right inner rim catches crisp light.
    const depth = clamp(Number(mat.depth ?? 0.65), 0.1, 1);
    const baseL = tone === "white" ? 0.95 : tone === "accent-soft" ? 0.78 : 0.60;
    const baseC = tone === "white" ? 0.008 : tone === "accent-soft" ? palette.chroma * 0.62 : palette.chroma * 0.92;
    fills.push({
      type: "GRADIENT_LINEAR",
      angle: 135,
      stops: [
        { offset: 0, color: oklchToColor(baseL - 0.11 * depth, baseC * 0.92, h) },
        { offset: 0.52, color: oklchToColor(baseL, baseC, h) },
        { offset: 1, color: oklchToColor(baseL + 0.12 * depth, baseC * 0.72, h) },
      ],
    });
    strokes.push({
      width: 2.5,
      align: "inside",
      gradient: {
        type: "GRADIENT_LINEAR",
        angle: 135,
        stops: [
          { offset: 0, color: oklchToColor(baseL - 0.22, baseC * 0.85, h, 0.22 * depth) },
          { offset: 0.55, color: "rgba(255, 255, 255, 0.12)" },
          { offset: 1, color: "rgba(255, 255, 255, 0.86)" },
        ],
      },
    });
    effects.push(
      {
        type: "INNER_SHADOW",
        x: Math.round(8 + depth * 10),
        y: Math.round(10 + depth * 12),
        blur: Math.round(20 + depth * 18),
        color: oklchToColor(baseL - 0.26, baseC * 0.8, h, 0.26 * depth),
      },
      {
        type: "INNER_SHADOW",
        x: -6,
        y: -6,
        blur: 18,
        color: `rgba(255, 255, 255, ${(0.42 + depth * 0.34).toFixed(3)})`,
      },
    );
    if (grain > 0.01) {
      effects.push({
        type: "NOISE",
        mode: "mono",
        frequency: 0.9,
        octaves: 3,
        contrast: 1.6,
        opacity: Number((0.025 + grain * 0.035).toFixed(3)),
        blendMode: "overlay",
      });
    }
  } else {
    // solid, matte, inner-glow
    const stops = toneGradientStops(tone, palette, hueShift);
    fills.push({ type: "GRADIENT_LINEAR", angle, stops });
    if (grain > 0.01) {
      effects.push({
        type: "NOISE",
        mode: "mono",
        frequency: 0.9,
        octaves: 3,
        contrast: 1.7,
        opacity: Number((0.025 + grain * 0.04).toFixed(3)),
        blendMode: tone === "white" ? "multiply" : "overlay",
      });
    }
    if (innerGlow > 0.01) {
      effects.push(
        { type: "INNER_SHADOW", x: 0, y: 0, blur: 20, spread: 1, color: `rgba(255, 255, 255, ${(0.16 + innerGlow * 0.28).toFixed(3)})` },
        { type: "INNER_SHADOW", x: 0, y: 4, blur: 10, color: `rgba(255, 255, 255, ${(0.20 + innerGlow * 0.30).toFixed(3)})` },
      );
    }
  }

  const shadow = buildElevationShadow(elevation, palette, tone, hueShift);
  if (shadow) effects.push(shadow);

  const compiled = {
    ...node,
    fills: node.fills && node.fills.length > 0 ? node.fills : fills,
    strokes: node.strokes && node.strokes.length > 0 ? node.strokes : strokes,
    effects: node.effects && node.effects.length > 0 ? node.effects : effects,
  };
  delete compiled.material;

  if (Array.isArray(node.children)) {
    compiled.children = node.children.map((c) => compileNodeMaterial(c, palette));
  }
  return compiled;
}

/**
 * Expand any parametric `palette` + node `material` specs into concrete Figma v2 nodes.
 * Pure raw Figma specs (without `material`) pass through untouched.
 */
export function compileParametricSpec(spec) {
  if (!spec || typeof spec !== "object") return spec;
  const hasMaterial = (nodes) =>
    Array.isArray(nodes) &&
    nodes.some((n) => n && (n.material || hasMaterial(n.children)));

  if (!spec.palette && !hasMaterial(spec.children)) {
    return spec;
  }

  const palette = deriveOklchPalette(spec.palette || {});
  return {
    ...spec,
    children: (spec.children || []).map((child) => compileNodeMaterial(child, palette)),
  };
}
