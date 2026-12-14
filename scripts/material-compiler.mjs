/**
 * OKLCH perceptual palette generator (inspired by oklch.fyi) & parametric material compiler.
 *
 * Lets icons be authored strictly via geometry + bounded optical material parameters
 * (`surface`, `solid`, `frosted-glass`, `acrylic`, `matte`, `inner-glow`, `concave`) so AI agents
 * cannot hand-write muddy dark bottom inner shadows, dirty black blur blobs, or murky industrial colors.
 */

export const VALID_SURFACE_MODES = new Set([
  "light-mist",
  "warm-paper",
  "pastel-tint",
  "vivid-gradient",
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

function findMaxGamutChroma(L, H) {
  let lo = 0;
  let hi = 0.4;
  for (let i = 0; i < 18; i++) {
    const mid = (lo + hi) / 2;
    if (inGamut(oklchToLinearSrgb(L, mid, H))) lo = mid;
    else hi = mid;
  }
  return lo;
}

function hueBump(h, center, width) {
  let d = Math.abs(normalizeHue(h) - center);
  if (d > 180) d = 360 - d;
  return Math.exp(-0.5 * (d / width) * (d / width));
}

/**
 * Per-hue perceptual sweet-spot compensation & analogous hue shift.
 *
 * Ensures every chromatic band stays in a luminous, modern Apple/Linear zone:
 * - Red (~25°): coral-vermilion -> rose-crimson (never dried-blood / brick red)
 * - Orange/Yellow (~55°–92°): apricot/gold -> tangerine (never muddy brown or olive)
 * - Green/Cyan (~145°–185°): spring-mint/aqua -> emerald/lagoon (never postal green or R=00 teal)
 * - Blue/Purple (~250°–295°): sky-azure/orchid -> cobalt/indigo (never stiff R=00 navy or muddy plum)
 */
export function getHueSweetSpot(hue) {
  const H = normalizeHue(hue);

  // Mid/bright lightness adjustment (tapered smoothly to 0 above L=0.84 so pastels never blow out)
  const lMidShift =
    -0.036 * hueBump(H, 22, 18) +
    0.030 * hueBump(H, 55, 18) +
    0.072 * hueBump(H, 92, 22) +
    0.028 * hueBump(H, 148, 22) +
    0.030 * hueBump(H, 188, 22) +
    0.006 * hueBump(H, 248, 22) +
    -0.014 * hueBump(H, 295, 22);

  // Deeper-stop lightness floor boost preventing dark/murky collapse
  const lDeepLift =
    0.036 * hueBump(H, 22, 20) +
    0.080 * hueBump(H, 55, 20) +
    0.108 * hueBump(H, 92, 22) +
    0.060 * hueBump(H, 148, 24) +
    0.054 * hueBump(H, 188, 24) +
    0.036 * hueBump(H, 250, 24) +
    0.032 * hueBump(H, 295, 24);

  // Smooth analogous hue shift (~±10°–14°) keeping temperature coherent across gradient stops
  const coolArc = clamp(
    hueBump(H, 195, 42) + 0.92 * hueBump(H, 148, 22) + 0.92 * hueBump(H, 245, 20),
    0,
    1,
  );
  const dir = 1 - 2 * coolArc; // +1 for warm & purple, -1 for green/cyan/blue
  const greenDamp = 1 - 0.62 * hueBump(H, 144, 18); // keep green top fresh leaf-mint, not chartreuse
  const topShift = Number((13 * dir * greenDamp).toFixed(1));
  const botShift = Number((-13.5 * dir).toFixed(1));

  // sRGB gamut headroom: prevents single-channel hard clipping (e.g. R=00) on green/cyan/blue
  const gamutHeadroom =
    0.92 -
    0.05 * hueBump(H, 150, 28) -
    0.06 * hueBump(H, 188, 26) -
    0.03 * hueBump(H, 248, 24);

  return { lMidShift, lDeepLift, topShift, botShift, gamutHeadroom };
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
 * Sweet-spot calibrated OKLCH color generator used by parametric surfaces and tones.
 * Applies per-hue lightness compensation and gamut headroom to avoid muddy/clipped colors.
 */
function sweetOklchToColor(L, C, H, alpha = 1, { deepWeight = 0, headroomScale = 1 } = {}) {
  const hh = normalizeHue(H);
  const ss = getHueSweetSpot(hh);
  const pastelFade = clamp((0.91 - L) / 0.12, 0, 1);
  const lAdj = L + ss.lMidShift * (1 - deepWeight) * pastelFade + ss.lDeepLift * deepWeight;
  const lc = clamp(lAdj, 0, 0.992);
  const maxC = findMaxGamutChroma(lc, hh);
  const cap = maxC * clamp(ss.gamutHeadroom * headroomScale, 0.65, 0.95);
  const cEff = Math.min(Math.max(0, C), cap);
  return oklchToColor(lc, cEff, hh, alpha);
}

/**
 * Derive a unified, temperature-coherent OKLCH palette from { hue, baseHue?, chroma, surface }.
 *
 * Primary base surfaces follow near-white / near-black polarity discipline:
 * - Near-white light stages: `light-mist`, `warm-paper`, `pastel-tint`
 * - Near-black dark stages: `dark-anodized`, `tinted-satin`
 * - Opt-in full-color stage: `vivid-gradient`
 *
 * Optional `baseHue` decouples the base undertone from foreground `hue` so tinted bases
 * can form deliberate contrasting / split-temperature pairings instead of same-hue monochrome stacks.
 */
export function deriveOklchPalette(paletteSpec = {}) {
  const hue = normalizeHue(paletteSpec.hue ?? 240);
  const baseHue = paletteSpec.baseHue !== undefined ? normalizeHue(paletteSpec.baseHue) : hue;
  const chroma = clamp(Number(paletteSpec.chroma ?? 0.14), 0, 0.24);
  const surface = VALID_SURFACE_MODES.has(paletteSpec.surface) ? paletteSpec.surface : "light-mist";
  const baseSs = getHueSweetSpot(baseHue);

  const isDarkBase = surface === "dark-anodized" || surface === "tinted-satin";
  const isVividBase = surface === "vivid-gradient";
  const isColoredBase = isVividBase;

  let baseStops;
  let baseStroke = null;
  if (surface === "light-mist") {
    // Near-white cool stage with subtle neutral edge definition
    baseStops = [
      { offset: 0, color: oklchToColor(0.986, 0.002, 250) },
      { offset: 1, color: oklchToColor(0.952, 0.004, 250) },
    ];
    baseStroke = { color: oklchToColor(0.28, 0.01, 250, 0.08), width: 2, align: "inside" };
  } else if (surface === "warm-paper") {
    // Near-white warm porcelain/paper stage
    baseStops = [
      { offset: 0, color: oklchToColor(0.985, 0.005, 80) },
      { offset: 1, color: oklchToColor(0.950, 0.009, 80) },
    ];
    baseStroke = { color: oklchToColor(0.32, 0.015, 80, 0.08), width: 2, align: "inside" };
  } else if (surface === "pastel-tint") {
    // Near-white porcelain glaze with an ultra-subtle whisper of baseHue (L ~ 0.986 -> 0.954)
    baseStops = [
      { offset: 0, color: oklchToColor(0.986, Math.min(0.007, chroma * 0.05), baseHue + baseSs.topShift * 0.4) },
      { offset: 1, color: oklchToColor(0.954, Math.min(0.015, chroma * 0.11), baseHue + baseSs.botShift * 0.4) },
    ];
    baseStroke = {
      color: oklchToColor(0.36, Math.min(0.03, chroma * 0.20), baseHue, 0.09),
      width: 2,
      align: "inside",
    };
  } else if (surface === "vivid-gradient") {
    // Opt-in luminous full-color surface (L ~ 0.77 -> 0.63 + analogous hue shift)
    baseStops = [
      { offset: 0, color: sweetOklchToColor(0.77, chroma * 1.04, baseHue + baseSs.topShift, 1, { deepWeight: 0 }) },
      { offset: 0.48, color: sweetOklchToColor(0.71, chroma * 1.08, baseHue, 1, { deepWeight: 0.25 }) },
      { offset: 1, color: sweetOklchToColor(0.63, chroma * 1.05, baseHue + baseSs.botShift, 1, { deepWeight: 0.50 }) },
    ];
    baseStroke = {
      width: 1.5,
      align: "inside",
      gradient: {
        type: "GRADIENT_LINEAR",
        angle: 165,
        stops: [
          { offset: 0, color: "rgba(255, 255, 255, 0.30)" },
          { offset: 1, color: "rgba(255, 255, 255, 0.06)" },
        ],
      },
    };
  } else if (surface === "tinted-satin") {
    // Near-black hue-tinted obsidian surface (L ~ 0.35 -> 0.22 -> 0.13, restrained undertone)
    baseStops = [
      { offset: 0, color: oklchToColor(0.35, Math.min(0.030, chroma * 0.21), baseHue + baseSs.topShift * 0.45) },
      { offset: 0.48, color: oklchToColor(0.22, Math.min(0.023, chroma * 0.16), baseHue) },
      { offset: 1, color: oklchToColor(0.13, Math.min(0.015, chroma * 0.10), baseHue + baseSs.botShift * 0.45) },
    ];
  } else {
    // dark-anodized: near-black machined charcoal (~10:1 luminance sweep tinted subtly with baseHue)
    baseStops = [
      { offset: 0, color: oklchToColor(0.38, Math.min(0.010, chroma * 0.07), baseHue) },
      { offset: 0.46, color: oklchToColor(0.23, Math.min(0.008, chroma * 0.05), baseHue) },
      { offset: 1, color: oklchToColor(0.11, Math.min(0.006, chroma * 0.04), baseHue) },
    ];
  }

  return {
    hue,
    baseHue,
    chroma,
    surface,
    isDarkBase,
    isVividBase,
    isColoredBase,
    baseStops,
    baseStroke,
  };
}

/**
 * Polarity-aware foreground tone ramps:
 * - On near-black dark bases (`dark-anodized`, `tinted-satin`): white & luminous light/pastel tones
 * - On near-white light bases (`light-mist`, `warm-paper`, `pastel-tint`): deep ink & crisp rich darker tones
 * - On opt-in `vivid-gradient`: luminous mid-bright tones balanced against saturated base
 */
function toneGradientStops(tone, palette, hueShift = 0) {
  const h = normalizeHue(palette.hue + clamp(Number(hueShift || 0), -45, 45));
  const c = palette.chroma;
  const ss = getHueSweetSpot(h);

  if (tone === "base") return palette.baseStops;
  if (tone === "white") {
    return palette.isDarkBase
      ? [
          { offset: 0, color: oklchToColor(0.996, 0.003, h) },
          { offset: 1, color: oklchToColor(0.938, 0.012, h) },
        ]
      : [
          { offset: 0, color: oklchToColor(0.996, 0.002, h) },
          { offset: 1, color: oklchToColor(0.962, 0.008, h) },
        ];
  }
  if (tone === "ink") {
    // Pure neutral / whisper-cool obsidian charcoal — never taint black ink with green/yellow/brown mud.
    const isCoolHue = h >= 210 && h <= 290;
    const inkHue = isCoolHue ? h : 250;
    const inkTopC = isCoolHue ? Math.min(0.008, c * 0.055) : 0.003;
    const inkBotC = isCoolHue ? Math.min(0.006, c * 0.04) : 0.002;
    return [
      { offset: 0, color: oklchToColor(0.27, inkTopC, inkHue) },
      { offset: 1, color: oklchToColor(0.14, inkBotC, inkHue) },
    ];
  }

  if (palette.isDarkBase) {
    // Near-black dark surface -> luminous light/pastel foreground tones
    if (tone === "accent-soft") {
      return [
        { offset: 0, color: sweetOklchToColor(0.935, c * 0.34, h + ss.topShift * 0.5, 1, { deepWeight: 0 }) },
        { offset: 1, color: sweetOklchToColor(0.865, c * 0.46, h + ss.botShift * 0.5, 1, { deepWeight: 0 }) },
      ];
    }
    if (tone === "accent-deep") {
      return [
        { offset: 0, color: sweetOklchToColor(0.69, c * 0.90, h + ss.topShift * 0.7, 1, { deepWeight: 0.30 }) },
        { offset: 1, color: sweetOklchToColor(0.59, c * 0.86, h + ss.botShift * 0.7, 1, { deepWeight: 0.55 }) },
      ];
    }
    // default "accent" on dark: bright, airy luminous tint
    return [
      { offset: 0, color: sweetOklchToColor(0.83, c * 0.84, h + ss.topShift * 0.85, 1, { deepWeight: 0 }) },
      { offset: 1, color: sweetOklchToColor(0.73, c * 0.94, h + ss.botShift * 0.85, 1, { deepWeight: 0.12 }) },
    ];
  }

  if (palette.isVividBase) {
    // Opt-in vivid colored surface -> clean balanced chromatic tones
    if (tone === "accent-soft") {
      return [
        { offset: 0, color: sweetOklchToColor(0.86, c * 0.50, h + ss.topShift * 0.6, 1, { deepWeight: 0 }) },
        { offset: 1, color: sweetOklchToColor(0.78, c * 0.62, h + ss.botShift * 0.6, 1, { deepWeight: 0.08 }) },
      ];
    }
    if (tone === "accent-deep") {
      return [
        { offset: 0, color: sweetOklchToColor(0.58, c * 0.92, h + ss.topShift * 0.7, 1, { deepWeight: 0.68, headroomScale: 0.94 }) },
        { offset: 1, color: sweetOklchToColor(0.48, c * 0.84, h + ss.botShift * 0.7, 1, { deepWeight: 0.96, headroomScale: 0.90 }) },
      ];
    }
    return [
      { offset: 0, color: sweetOklchToColor(0.74, c * 1.06, h + ss.topShift * 0.9, 1, { deepWeight: 0.08 }) },
      { offset: 1, color: sweetOklchToColor(0.64, c * 1.10, h + ss.botShift * 0.9, 1, { deepWeight: 0.42 }) },
    ];
  }

  // Near-white light surface -> keep chromatic accents in their pure, luminous modern sweet spot
  // (never crush red/green/orange down to L=0.50 brick/chalkboard mud; use pure neutral `ink` for deep anchors)
  if (tone === "accent-soft") {
    return [
      { offset: 0, color: sweetOklchToColor(0.83, c * 0.58, h + ss.topShift * 0.65, 1, { deepWeight: 0 }) },
      { offset: 1, color: sweetOklchToColor(0.75, c * 0.68, h + ss.botShift * 0.65, 1, { deepWeight: 0.10 }) },
    ];
  }
  if (tone === "accent-deep") {
    return [
      { offset: 0, color: sweetOklchToColor(0.50, Math.min(0.105, c * 0.78), h + ss.topShift * 0.6, 1, { deepWeight: 0.68, headroomScale: 0.88 }) },
      { offset: 1, color: sweetOklchToColor(0.39, Math.min(0.088, c * 0.66), h + ss.botShift * 0.6, 1, { deepWeight: 0.85, headroomScale: 0.84 }) },
    ];
  }
  // default "accent" on light: high-clarity Apple/Linear modern accent
  return [
    { offset: 0, color: sweetOklchToColor(0.72, c * 1.08, h + ss.topShift * 0.9, 1, { deepWeight: 0.10, headroomScale: 0.94 }) },
    { offset: 1, color: sweetOklchToColor(0.62, c * 1.12, h + ss.botShift * 0.9, 1, { deepWeight: 0.42, headroomScale: 0.92 }) },
  ];
}

function buildElevationShadow(elevation, palette, tone, hueShift = 0) {
  if (!elevation || elevation === "none") return null;
  const h = normalizeHue(palette.hue + clamp(Number(hueShift || 0), -45, 45));
  const isAccent = tone === "accent" || tone === "accent-soft" || tone === "accent-deep";
  const isFloat = elevation === "float";

  let shadowColor;
  if (palette.isDarkBase) {
    shadowColor = oklchToColor(0.08, Math.min(0.025, palette.chroma * 0.18), h, isFloat ? 0.36 : 0.24);
  } else if (palette.isVividBase) {
    shadowColor = sweetOklchToColor(0.38, palette.chroma * 0.68, h, isFloat ? 0.26 : 0.18, { deepWeight: 0.9, headroomScale: 0.90 });
  } else if (isAccent) {
    shadowColor = sweetOklchToColor(0.42, palette.chroma * 0.60, h, isFloat ? 0.22 : 0.14, { deepWeight: 0.85, headroomScale: 0.88 });
  } else {
    shadowColor = oklchToColor(0.24, Math.min(0.024, palette.chroma * 0.16), h, isFloat ? 0.16 : 0.10);
  }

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
  const defaultTone = type === "surface" ? "base" : palette.isDarkBase ? "white" : "ink";
  const tone = VALID_MATERIAL_TONES.has(mat.tone) ? mat.tone : defaultTone;
  const hueShift = Number(mat.hueShift || 0);
  const h = normalizeHue(palette.hue + clamp(hueShift, -45, 45));
  const ss = getHueSweetSpot(h);
  const frost = clamp(Number(mat.frost ?? (type === "frosted-glass" ? 0.8 : type === "acrylic" ? 0.45 : 0)), 0, 1);
  const grain = clamp(Number(mat.grain ?? (type === "matte" ? 0.6 : type === "surface" ? 0.45 : 0)), 0, 1);
  const defaultInnerGlow =
    type === "inner-glow"
      ? 0.85
      : type === "surface"
        ? palette.isDarkBase
          ? 0.82
          : palette.isVividBase
            ? 0.65
            : 0
        : 0;
  const innerGlow = clamp(Number(mat.innerGlow ?? defaultInnerGlow), 0, 1);
  const elevation = VALID_ELEVATIONS.has(mat.elevation) ? mat.elevation : "none";
  const angle = Number(mat.angle ?? (type === "surface" ? 185 : 150));

  const fills = [];
  const strokes = [];
  const effects = [];

  if (type === "surface") {
    fills.push({ type: "GRADIENT_LINEAR", angle, stops: palette.baseStops });
    if (palette.baseStroke) strokes.push(palette.baseStroke);
    if (grain > 0.01) {
      const isDark = palette.isDarkBase;
      const isVivid = palette.isVividBase;
      effects.push({
        type: "NOISE",
        mode: "mono",
        frequency: isDark ? 0.8 : 0.9,
        octaves: 3,
        contrast: isDark ? 2.0 : isVivid ? 1.65 : 1.5,
        opacity: Number((isDark ? 0.03 + grain * 0.05 : isVivid ? 0.02 + grain * 0.038 : 0.018 + grain * 0.03).toFixed(3)),
        blendMode: isDark || isVivid ? "overlay" : "multiply",
      });
    }
    if (innerGlow > 0.01) {
      if (palette.isDarkBase) {
        effects.push(
          { type: "INNER_SHADOW", x: 0, y: 0, blur: 26, spread: 3, color: `rgba(255, 255, 255, ${(0.16 + innerGlow * 0.24).toFixed(3)})` },
          { type: "INNER_SHADOW", x: 0, y: 4, blur: 12, spread: 1, color: `rgba(255, 255, 255, ${(0.20 + innerGlow * 0.26).toFixed(3)})` },
        );
      } else if (palette.isVividBase) {
        effects.push(
          { type: "INNER_SHADOW", x: 0, y: 0, blur: 22, spread: 2, color: `rgba(255, 255, 255, ${(0.14 + innerGlow * 0.18).toFixed(3)})` },
          { type: "INNER_SHADOW", x: 0, y: 4, blur: 12, spread: 1, color: `rgba(255, 255, 255, ${(0.24 + innerGlow * 0.28).toFixed(3)})` },
        );
      } else {
        effects.push(
          { type: "INNER_SHADOW", x: 0, y: 3, blur: 12, color: `rgba(255, 255, 255, ${(0.55 + innerGlow * 0.35).toFixed(3)})` },
        );
      }
    }
  } else if (type === "frosted-glass") {
    const isDark = palette.isDarkBase;
    const isVivid = palette.isVividBase;
    const topAlpha = isDark
      ? 0.32 + (1 - frost) * 0.12
      : isVivid
        ? 0.42 + (1 - frost) * 0.14
        : 0.56 + (1 - frost) * 0.12;
    const botAlpha = isDark
      ? 0.12 + (1 - frost) * 0.08
      : isVivid
        ? 0.18 + (1 - frost) * 0.10
        : 0.32 + (1 - frost) * 0.10;
    fills.push({
      type: "GRADIENT_LINEAR",
      angle: 145,
      stops: [
        { offset: 0, color: oklchToColor(0.99, 0.004, h, topAlpha) },
        { offset: 1, color: oklchToColor(0.95, 0.010, h, botAlpha) },
      ],
    });
    strokes.push({
      width: 2.5,
      align: "inside",
      gradient: {
        type: "GRADIENT_LINEAR",
        angle: 140,
        stops: [
          { offset: 0, color: "rgba(255, 255, 255, 0.95)" },
          {
            offset: 1,
            color: isDark || isVivid
              ? "rgba(255, 255, 255, 0.28)"
              : oklchToColor(0.36, 0.020, h, 0.22),
          },
        ],
      },
    });
    effects.push({
      type: "BACKGROUND_BLUR",
      radius: Math.round(20 + frost * 28),
      saturate: Math.round(128 + frost * 26),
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
      color: isDark ? "rgba(255, 255, 255, 0.48)" : isVivid ? "rgba(255, 255, 255, 0.64)" : "rgba(255, 255, 255, 0.88)",
    });
  } else if (type === "acrylic") {
    // True translucent tinted crystal glass (alpha ~ 0.54 -> 0.68) so acrylic stays airy
    // and forms genuine weight contrast against a solid anchor rather than a second heavy brick.
    let acrylicStops;
    if (tone === "white" || tone === "ink") {
      acrylicStops =
        tone === "white"
          ? [
              { offset: 0, color: oklchToColor(0.992, 0.004, h, 0.64) },
              { offset: 1, color: oklchToColor(0.950, 0.010, h, 0.46) },
            ]
          : [
              { offset: 0, color: oklchToColor(0.30, 0.004, 250, 0.62) },
              { offset: 1, color: oklchToColor(0.18, 0.003, 250, 0.72) },
            ];
    } else if (palette.isDarkBase) {
      if (tone === "accent-soft") {
        acrylicStops = [
          { offset: 0, color: sweetOklchToColor(0.94, palette.chroma * 0.36, h + ss.topShift * 0.5, 0.58, { deepWeight: 0 }) },
          { offset: 1, color: sweetOklchToColor(0.86, palette.chroma * 0.48, h + ss.botShift * 0.5, 0.72, { deepWeight: 0 }) },
        ];
      } else if (tone === "accent-deep") {
        acrylicStops = [
          { offset: 0, color: sweetOklchToColor(0.72, palette.chroma * 0.88, h + ss.topShift * 0.7, 0.56, { deepWeight: 0.22 }) },
          { offset: 1, color: sweetOklchToColor(0.62, palette.chroma * 0.86, h + ss.botShift * 0.7, 0.70, { deepWeight: 0.46 }) },
        ];
      } else {
        acrylicStops = [
          { offset: 0, color: sweetOklchToColor(0.85, palette.chroma * 0.80, h + ss.topShift * 0.8, 0.56, { deepWeight: 0 }) },
          { offset: 1, color: sweetOklchToColor(0.75, palette.chroma * 0.90, h + ss.botShift * 0.8, 0.70, { deepWeight: 0.10 }) },
        ];
      }
    } else if (tone === "accent-soft") {
      acrylicStops = [
        { offset: 0, color: sweetOklchToColor(0.84, palette.chroma * 0.58, h + ss.topShift * 0.6, 0.54, { deepWeight: 0 }) },
        { offset: 1, color: sweetOklchToColor(0.76, palette.chroma * 0.68, h + ss.botShift * 0.6, 0.68, { deepWeight: 0.10 }) },
      ];
    } else if (tone === "accent-deep") {
      acrylicStops = [
        { offset: 0, color: sweetOklchToColor(0.54, Math.min(0.10, palette.chroma * 0.76), h + ss.topShift * 0.55, 0.58, { deepWeight: 0.58, headroomScale: 0.88 }) },
        { offset: 1, color: sweetOklchToColor(0.44, Math.min(0.085, palette.chroma * 0.64), h + ss.botShift * 0.55, 0.70, { deepWeight: 0.76, headroomScale: 0.84 }) },
      ];
    } else {
      acrylicStops = [
        { offset: 0, color: sweetOklchToColor(0.74, palette.chroma * 1.04, h + ss.topShift * 0.85, 0.56, { deepWeight: 0.08, headroomScale: 0.94 }) },
        { offset: 1, color: sweetOklchToColor(0.64, palette.chroma * 1.08, h + ss.botShift * 0.85, 0.70, { deepWeight: 0.36, headroomScale: 0.92 }) },
      ];
    }
    fills.push({ type: "GRADIENT_LINEAR", angle, stops: acrylicStops });
    strokes.push({
      width: 2.5,
      align: "inside",
      gradient: {
        type: "GRADIENT_LINEAR",
        angle: 140,
        stops: [
          { offset: 0, color: "rgba(255, 255, 255, 0.88)" },
          { offset: 1, color: "rgba(255, 255, 255, 0.24)" },
        ],
      },
    });
    if (frost > 0.05) {
      effects.push({ type: "BACKGROUND_BLUR", radius: Math.round(16 + frost * 24), saturate: 135 });
    }
    effects.push({
      type: "INNER_SHADOW",
      x: 0,
      y: 4,
      blur: 16,
      color: "rgba(255, 255, 255, 0.56)",
    });
  } else if (type === "concave") {
    // Tactile pressed dimple / concave indentation under top-left key light:
    // polarity-aligned lightness so dark bases get luminous light dimples and light bases get rich deeper dimples.
    const depth = clamp(Number(mat.depth ?? 0.65), 0.1, 1);
    const isNeutral = tone === "white" || tone === "ink";
    const baseL =
      tone === "white"
        ? 0.95
        : tone === "ink"
          ? 0.26
          : palette.isDarkBase
            ? tone === "accent-soft"
              ? 0.90
              : tone === "accent-deep"
                ? 0.66
                : 0.80
            : tone === "accent-soft"
              ? 0.82
              : tone === "accent-deep"
                ? 0.48
                : 0.69;
    const baseC =
      tone === "white"
        ? 0.008
        : tone === "ink"
          ? 0.004
          : palette.isDarkBase
            ? tone === "accent-soft"
              ? palette.chroma * 0.40
              : palette.chroma * 0.84
            : tone === "accent-deep"
              ? Math.min(0.088, palette.chroma * 0.66)
              : palette.chroma * 1.02;

    const shadeColor = (L, C, hueDeg, alpha = 1, deepWeight = 0.5) =>
      isNeutral
        ? oklchToColor(clamp(L, 0.08, 0.99), C, tone === "ink" ? 250 : hueDeg, alpha)
        : sweetOklchToColor(L, C, hueDeg, alpha, { deepWeight, headroomScale: 0.90 });

    fills.push({
      type: "GRADIENT_LINEAR",
      angle: 135,
      stops: [
        { offset: 0, color: shadeColor(baseL - 0.10 * depth, baseC * 0.90, h + ss.botShift * 0.5, 1, 0.72) },
        { offset: 0.52, color: shadeColor(baseL, baseC, h, 1, 0.35) },
        { offset: 1, color: shadeColor(baseL + 0.10 * depth, baseC * 0.78, h + ss.topShift * 0.5, 1, 0.08) },
      ],
    });
    strokes.push({
      width: 2.5,
      align: "inside",
      gradient: {
        type: "GRADIENT_LINEAR",
        angle: 135,
        stops: [
          { offset: 0, color: shadeColor(baseL - 0.18, baseC * 0.78, h + ss.botShift * 0.4, 0.20 * depth, 0.88) },
          { offset: 0.55, color: "rgba(255, 255, 255, 0.14)" },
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
        color: shadeColor(baseL - 0.20, baseC * 0.72, h + ss.botShift * 0.4, 0.22 * depth, 0.92),
      },
      {
        type: "INNER_SHADOW",
        x: -6,
        y: -6,
        blur: 18,
        color: `rgba(255, 255, 255, ${(0.44 + depth * 0.34).toFixed(3)})`,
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
