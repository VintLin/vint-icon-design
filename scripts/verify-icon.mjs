#!/usr/bin/env node
/**
 * vint-icon-design validator (zero external dependencies).
 *
 * Validates:
 *   1. Declarative layer-stack specs (`*.icon.json`)
 *   2. Vector icons (`*.svg`: UI 24x24, App 1024x1024, or Showcase)
 *   3. Rendered App Icon masters (`*.png`: exact square RGBA dimensions)
 *
 * Usage:
 *   node scripts/verify-icon.mjs <file-or-dir> [...] [--type auto|ui|app|showcase] [--strict] [--json]
 */

import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import {
  VALID_ELEVATIONS,
  VALID_MATERIAL_TONES,
  VALID_MATERIAL_TYPES,
  VALID_SURFACE_MODES,
} from "./material-compiler.mjs";

const PERSONAL_PATH_RE =
  /(\/Users\/[A-Za-z0-9._-]+\/|\/home\/[A-Za-z0-9._-]+\/|C:\\Users\\[A-Za-z0-9._-]+\\)/;

const FORBIDDEN_PATTERNS = [
  { re: /<script\b/i, code: "FORBIDDEN_SCRIPT", msg: "Forbidden <script> tag in SVG" },
  { re: /<foreignObject\b/i, code: "FORBIDDEN_FOREIGN_OBJECT", msg: "Forbidden <foreignObject> tag in SVG" },
  { re: /<image\b/i, code: "FORBIDDEN_IMAGE", msg: "Embedded or external raster <image> is forbidden in vector icons" },
  { re: /<(?:iframe|object|embed)\b/i, code: "FORBIDDEN_EMBED", msg: "Forbidden embedded HTML/object element in SVG" },
  { re: /@import\b/i, code: "FORBIDDEN_IMPORT", msg: "Remote @import rule is forbidden in self-contained SVG" },
  { re: /\bon(?:load|click|error|mouseover|mouseout|focus|blur|animationstart)\s*=/i, code: "FORBIDDEN_EVENT_HANDLER", msg: "Inline event handler attribute is forbidden" },
  { re: /\burl\(\s*["']?https?:\/\//i, code: "EXTERNAL_URL_REF", msg: "External HTTP(S) url() reference is forbidden" },
  { re: /\b(?:xlink:)?href\s*=\s*["']\s*https?:\/\//i, code: "EXTERNAL_HREF", msg: "External HTTP(S) href reference is forbidden" },
];

const VALID_MASK_SHAPES = new Set(["apple-squircle", "rounded-rect", "circle", "none"]);
const VALID_NODE_TYPES = new Set(["rect", "squircle", "ellipse", "path", "text", "group"]);
const VALID_EFFECT_TYPES = new Set(["INNER_SHADOW", "DROP_SHADOW", "LAYER_BLUR", "BACKGROUND_BLUR", "PROGRESSIVE_BLUR", "NOISE", "TEXTURE"]);

function estimateColorLuminance(colorStr) {
  if (!colorStr) return null;
  const s = String(colorStr).trim();
  const hex = s.match(/^#([0-9a-f]{6})$/i);
  if (hex) {
    const r = parseInt(hex[1].slice(0, 2), 16) / 255;
    const g = parseInt(hex[1].slice(2, 4), 16) / 255;
    const b = parseInt(hex[1].slice(4, 6), 16) / 255;
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
  const rgba = s.match(/^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/i);
  if (rgba) {
    const r = Number(rgba[1]) / 255;
    const g = Number(rgba[2]) / 255;
    const b = Number(rgba[3]) / 255;
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
  return null;
}

export function parseViewBox(svgOpenTag) {
  const m = svgOpenTag.match(/\bviewBox\s*=\s*["']([^"']+)["']/i);
  if (!m) return null;
  const parts = m[1].trim().split(/[\s,]+/).map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isFinite(n))) {
    return { valid: false, raw: m[1] };
  }
  const [minX, minY, width, height] = parts;
  if (width <= 0 || height <= 0) return { valid: false, raw: m[1] };
  return { valid: true, minX, minY, width, height, raw: m[1] };
}

export function checkXmlBalance(src) {
  const issues = [];
  const cleaned = src
    .replace(/<\?xml[\s\S]*?\?>/gi, "")
    .replace(/<!DOCTYPE[\s\S]*?>/gi, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<!\[CDATA\[[\s\S]*?\]\]>/g, "");

  const noStyle = cleaned.replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, "");
  if (/&(?!amp;|lt;|gt;|quot;|apos;|#\d+;|#x[0-9a-fA-F]+;)/.test(noStyle)) {
    issues.push({ level: "error", code: "XML_UNESCAPED_AMP", msg: "Unescaped '&' detected in SVG markup; use '&amp;'" });
  }

  const stack = [];
  const tagRe = /<\/?([A-Za-z_][\w:.-]*)(?:\s[^<>]*?)?(\/?)>/g;
  let match;
  while ((match = tagRe.exec(noStyle)) !== null) {
    const full = match[0];
    const name = match[1];
    const isClosing = full.startsWith("</");
    const isSelfClosing = match[2] === "/";
    if (isSelfClosing) continue;
    if (!isClosing) {
      stack.push(name);
    } else {
      const top = stack.pop();
      if (top !== name) {
        issues.push({
          level: "error",
          code: "XML_TAG_MISMATCH",
          msg: `XML tag mismatch: expected </${top ?? "none"}>, found </${name}>`,
        });
        break;
      }
    }
  }
  if (stack.length > 0 && issues.length === 0) {
    issues.push({ level: "error", code: "XML_UNCLOSED_TAG", msg: `Unclosed XML tag(s): <${stack.join(">, <")}>` });
  }
  return issues;
}

function checkUiPrimitiveBounds(body, vb, strokeWidth) {
  const issues = [];
  const halfStroke = strokeWidth / 2;
  const maxBoundX = vb.minX + vb.width;
  const maxBoundY = vb.minY + vb.height;
  const pad = vb.width >= 24 ? 1.5 : 0.75;

  const numAttr = (tag, attr) => {
    const m = tag.match(new RegExp(`\\b${attr}\\s*=\\s*["'](-?\\d+(?:\\.\\d+)?)["']`, "i"));
    return m ? Number(m[1]) : null;
  };

  const inspectBox = (kind, x1, y1, x2, y2, hasStroke) => {
    const bleed = hasStroke ? halfStroke : 0;
    const ox1 = x1 - bleed;
    const oy1 = y1 - bleed;
    const ox2 = x2 + bleed;
    const oy2 = y2 + bleed;
    if (ox1 < vb.minX - 0.1 || oy1 < vb.minY - 0.1 || ox2 > maxBoundX + 0.1 || oy2 > maxBoundY + 0.1) {
      issues.push({
        level: "error",
        code: "UI_CANVAS_CLIP",
        msg: `<${kind}> clips outside viewBox (${ox1.toFixed(2)},${oy1.toFixed(2)}..${ox2.toFixed(2)},${oy2.toFixed(2)})`,
      });
    } else if (
      vb.width === 24 &&
      (ox1 < pad - 0.1 || oy1 < pad - 0.1 || ox2 > 24 - pad + 0.1 || oy2 > 24 - pad + 0.1)
    ) {
      issues.push({
        level: "warn",
        code: "UI_MARGIN_TIGHT",
        msg: `<${kind}> encroaches into the 2px safe margin`,
      });
    }
  };

  for (const tag of body.match(/<rect\b[^>]*>/gi) || []) {
    if (/\btransform\s*=/i.test(tag)) continue;
    const x = numAttr(tag, "x") ?? 0;
    const y = numAttr(tag, "y") ?? 0;
    const w = numAttr(tag, "width");
    const h = numAttr(tag, "height");
    if (w !== null && h !== null) {
      inspectBox("rect", x, y, x + w, y + h, !/\bstroke\s*=\s*["']none["']/i.test(tag));
    }
  }

  for (const tag of body.match(/<circle\b[^>]*>/gi) || []) {
    if (/\btransform\s*=/i.test(tag)) continue;
    const cx = numAttr(tag, "cx");
    const cy = numAttr(tag, "cy");
    const r = numAttr(tag, "r");
    if (cx !== null && cy !== null && r !== null) {
      inspectBox("circle", cx - r, cy - r, cx + r, cy + r, !/\bstroke\s*=\s*["']none["']/i.test(tag));
    }
  }

  return issues;
}

/**
 * Validate a declarative `.icon.json` layer-stack specification.
 */
export function verifyIconSpec(rawJson, { fileName = "icon.icon.json", parametricOnly = false } = {}) {
  const issues = [];
  if (PERSONAL_PATH_RE.test(rawJson)) {
    issues.push({ level: "error", code: "PERSONAL_PATH_LEAK", msg: "Personal absolute filesystem path detected in spec" });
  }
  for (const rule of FORBIDDEN_PATTERNS) {
    if (rule.re.test(rawJson)) {
      issues.push({ level: "error", code: rule.code, msg: rule.msg });
    }
  }

  let spec;
  try {
    spec = JSON.parse(rawJson);
  } catch (err) {
    issues.push({ level: "error", code: "INVALID_JSON", msg: `Invalid JSON: ${err.message}` });
    return { fileName, type: "spec", byteSize: Buffer.byteLength(rawJson, "utf8"), issues };
  }

  if (spec.kind !== "app-icon" && spec.kind !== "ui-icon") {
    issues.push({ level: "error", code: "SPEC_INVALID_KIND", msg: `Expected kind "app-icon" or "ui-icon", got "${spec.kind}"` });
  }

  if (spec.kind === "app-icon") {
    if (spec.canvas !== 1024) {
      issues.push({ level: "warn", code: "SPEC_NON_1024_CANVAS", msg: `App icon canvas should be 1024, got ${spec.canvas}` });
    }
    const maskShape = spec.mask?.shape;
    if (!maskShape || !VALID_MASK_SHAPES.has(maskShape)) {
      issues.push({ level: "error", code: "SPEC_INVALID_MASK", msg: `Invalid mask.shape "${maskShape}"` });
    }
    if (!Array.isArray(spec.children) || spec.children.length === 0) {
      issues.push({ level: "error", code: "SPEC_MISSING_CHILDREN", msg: 'App icon spec must contain a non-empty "children" node array' });
      return { fileName, type: "spec", byteSize: Buffer.byteLength(rawJson, "utf8"), issues };
    }

    if (spec.palette) {
      const p = spec.palette;
      if (p.surface && !VALID_SURFACE_MODES.has(p.surface)) {
        issues.push({
          level: "error",
          code: "SPEC_INVALID_SURFACE",
          msg: `Invalid palette.surface "${p.surface}" (valid: ${[...VALID_SURFACE_MODES].join(", ")})`,
        });
      }
      if (p.hue !== undefined && !Number.isFinite(Number(p.hue))) {
        issues.push({ level: "error", code: "SPEC_INVALID_HUE", msg: `palette.hue must be a number (0-360), got "${p.hue}"` });
      }
      if (p.baseHue !== undefined && !Number.isFinite(Number(p.baseHue))) {
        issues.push({ level: "error", code: "SPEC_INVALID_BASE_HUE", msg: `palette.baseHue must be a number (0-360), got "${p.baseHue}"` });
      }
      if (p.chroma !== undefined && (Number(p.chroma) < 0 || Number(p.chroma) > 0.24)) {
        issues.push({ level: "error", code: "SPEC_CHROMA_OUT_OF_RANGE", msg: `palette.chroma=${p.chroma} exceeds calibrated OKLCH safe range [0, 0.24]` });
      }
    }

    const usesParametric = Boolean(spec.palette) || parametricOnly;
    const fgMaterials = [];

    const walk = (nodes) => {
      for (const n of nodes) {
        if (!n || typeof n !== "object") continue;
        const label = n.id || n.name || "unnamed";
        if (!VALID_NODE_TYPES.has(n.type)) {
          issues.push({ level: "error", code: "SPEC_INVALID_NODE_TYPE", msg: `Invalid node type "${n.type}" on "${label}"` });
        }

        if (n.material) {
          const m = n.material;
          if (!VALID_MATERIAL_TYPES.has(m.type)) {
            issues.push({ level: "error", code: "SPEC_INVALID_MATERIAL_TYPE", msg: `Invalid material.type "${m.type}" on "${label}"` });
          }
          if (m.tone !== undefined && !VALID_MATERIAL_TONES.has(m.tone)) {
            issues.push({ level: "error", code: "SPEC_INVALID_MATERIAL_TONE", msg: `Invalid material.tone "${m.tone}" on "${label}"` });
          }
          if (m.elevation !== undefined && !VALID_ELEVATIONS.has(m.elevation)) {
            issues.push({ level: "error", code: "SPEC_INVALID_ELEVATION", msg: `Invalid material.elevation "${m.elevation}" on "${label}"` });
          }
          for (const slider of ["frost", "grain", "innerGlow", "depth"]) {
            if (m[slider] !== undefined) {
              const v = Number(m[slider]);
              if (!Number.isFinite(v) || v < 0 || v > 1) {
                issues.push({ level: "error", code: "SPEC_SLIDER_OUT_OF_RANGE", msg: `material.${slider}=${m[slider]} on "${label}" must be within [0, 1]` });
              }
            }
          }
          if (Array.isArray(n.effects) && n.effects.length > 0) {
            issues.push({
              level: "error",
              code: "SPEC_RAW_EFFECTS_ON_MATERIAL",
              msg: `Node "${label}" uses parametric material and must not hand-author raw effects[]`,
            });
          }
          if (m.type !== "surface") fgMaterials.push({ label, material: m });
        } else if (usesParametric && n.type !== "group" && n.type !== "text") {
          issues.push({
            level: "error",
            code: "SPEC_MISSING_MATERIAL",
            msg: `Parametric spec node "${label}" must declare a calibrated "material" block instead of raw CSS/effects`,
          });
        }

        const hasLayerBlur = (n.effects || []).some((e) => e?.type === "LAYER_BLUR");
        if (hasLayerBlur && Number(n.opacity ?? 1) > 0.25) {
          const f0 = (n.fills || [])[0];
          const luma = f0?.type === "SOLID" ? estimateColorLuminance(f0.color) : null;
          if (luma !== null && luma < 0.22) {
            issues.push({
              level: "error",
              code: "SPEC_MUDDY_DARK_BLUR",
              msg: `Node "${label}" uses a muddy dark LAYER_BLUR shadow blob (${f0.color} @ ${n.opacity ?? 1}); use hue-matched soft elevation instead`,
            });
          }
        }

        for (const eff of n.effects || []) {
          if (!eff || !VALID_EFFECT_TYPES.has(eff.type)) {
            issues.push({ level: "error", code: "SPEC_INVALID_EFFECT", msg: `Invalid effect type "${eff?.type}" on "${label}"` });
          }
          if (eff?.type === "NOISE" && Number(eff.opacity ?? 0) > 0.12) {
            issues.push({ level: "warn", code: "SPEC_HEAVY_NOISE", msg: `NOISE opacity=${eff.opacity} is too heavy (keep <= 0.12 to avoid dirty grain)` });
          }
          if (eff?.type === "INNER_SHADOW" && Number(eff.y ?? 0) < 0) {
            const luma = estimateColorLuminance(eff.color);
            if (luma !== null && luma < 0.35) {
              issues.push({
                level: "error",
                code: "SPEC_DARK_BOTTOM_INNER_SHADOW",
                msg: `Node "${label}" uses a dark bottom INNER_SHADOW (${eff.color}, y=${eff.y}), which creates muddy 2008 bevels`,
              });
            }
          }
        }
        if (Array.isArray(n.children)) walk(n.children);
      }
    };
    walk(spec.children);

    // Parametric craft discipline checks: chromatic tension (anti-monochrome tint clash) & visual weight contrast
    if (usesParametric && fgMaterials.length > 0) {
      const surface = spec.palette?.surface || "light-mist";
      const isDarkBase = surface === "dark-anodized" || surface === "tinted-satin";
      const fgHue = Number(spec.palette?.hue ?? 240);
      const baseHue = spec.palette?.baseHue !== undefined ? Number(spec.palette.baseHue) : fgHue;

      const normHue = (h) => ((h % 360) + 360) % 360;
      const angleDiff = (a, b) => {
        const d = Math.abs(normHue(a - b));
        return d > 180 ? 360 - d : d;
      };

      const isChromaticTone = (tone) => tone === "accent" || tone === "accent-deep" || tone === "accent-soft";
      const effBaseHue = surface === "warm-paper" ? 80 : surface === "light-mist" ? 250 : normHue(baseHue);
      const isWarmTintedBase =
        surface === "warm-paper" ||
        (surface === "pastel-tint" && Number.isFinite(baseHue) && effBaseHue >= 10 && effBaseHue <= 105);

      if (surface === "pastel-tint" && Number.isFinite(fgHue) && Number.isFinite(baseHue)) {
        const hasSameHueFg = fgMaterials.some(({ material: m }) => {
          const tone = m.tone || (isDarkBase ? "white" : "ink");
          if (!isChromaticTone(tone)) return false;
          const nodeHue = fgHue + Number(m.hueShift || 0);
          return angleDiff(nodeHue, baseHue) < 25;
        });
        if (hasSameHueFg) {
          issues.push({
            level: "warn",
            code: "SPEC_MONOCHROME_TINT_CLASH",
            msg: 'pastel-tint base shares the same hue as its chromatic foreground (e.g. light green on dark green); use a neutral base (light-mist/warm-paper) or set a contrasting palette.baseHue (>= 30° apart)',
          });
        }
      }

      if (isWarmTintedBase && Number.isFinite(fgHue)) {
        const hasGreenCyanFg = fgMaterials.some(({ material: m }) => {
          const tone = m.tone || (isDarkBase ? "white" : "ink");
          if (!isChromaticTone(tone)) return false;
          const nh = normHue(fgHue + Number(m.hueShift || 0));
          return nh >= 115 && nh <= 205;
        });
        if (hasGreenCyanFg) {
          issues.push({
            level: "warn",
            code: "SPEC_WARM_BASE_GREEN_CLASH",
            msg: "Warm-tinted base (warm-paper or warm pastel-tint) paired with green/cyan foreground causes simultaneous-contrast muddying; pair green/cyan with clean neutral cool-white (light-mist) or near-black (dark-anodized / cool tinted-satin)",
          });
        }
      }

      if ((surface === "warm-paper" || surface === "pastel-tint") && Number.isFinite(fgHue)) {
        const hasMuddiedAcrylic = fgMaterials.some(({ material: m }) => {
          if (m.type !== "acrylic") return false;
          const tone = m.tone || (isDarkBase ? "white" : "ink");
          if (!isChromaticTone(tone)) return false;
          const nh = normHue(fgHue + Number(m.hueShift || 0));
          return angleDiff(nh, effBaseHue) >= 45;
        });
        if (hasMuddiedAcrylic) {
          issues.push({
            level: "warn",
            code: "SPEC_TINTED_BASE_ACRYLIC_MUD",
            msg: "Translucent chromatic acrylic over an opposite-hue tinted base mixes toward muddy gray via alpha blending; place colored acrylic on a pure neutral base (light-mist / dark-anodized) or use colorless frosted-glass",
          });
        }
      }

      if (fgMaterials.length >= 2) {
        const isHeavyOpaque = ({ material: m }) => {
          if (m.type === "frosted-glass" || m.type === "acrylic" || m.type === "concave") return false;
          const tone = m.tone || (isDarkBase ? "white" : "ink");
          return tone === "ink" || tone === "accent" || tone === "accent-deep";
        };
        if (fgMaterials.every(isHeavyOpaque)) {
          issues.push({
            level: "warn",
            code: "SPEC_DUAL_HEAVY_ELEMENTS",
            msg: "Multiple heavy opaque foreground elements compete for visual weight; balance heavy + light (e.g. pair 1 solid anchor with 1 translucent frosted-glass / acrylic or lighter white/accent-soft counterpart)",
          });
        }
      }
    }
  }

  return { fileName, type: "spec", byteSize: Buffer.byteLength(rawJson, "utf8"), issues };
}

/**
 * Validate a rendered PNG master (header, dimensions, RGBA color type).
 */
export function verifyIconPng(buf, { fileName = "icon.png" } = {}) {
  const issues = [];
  if (buf.length < 29 || buf.subarray(0, 8).toString("hex") !== "89504e470d0a1a0a") {
    issues.push({ level: "error", code: "PNG_INVALID_HEADER", msg: "Invalid PNG signature" });
    return { fileName, type: "png", byteSize: buf.length, issues };
  }
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  const colorType = buf.readUInt8(25); // 6 = RGBA

  if (width !== height) {
    issues.push({ level: "error", code: "PNG_NON_SQUARE", msg: `Rendered icon PNG must be square, got ${width}×${height}` });
  } else if (width < 512) {
    issues.push({ level: "warn", code: "PNG_LOW_RES", msg: `Master icon PNG should be 1024×1024 (at least 512×512), got ${width}×${height}` });
  }
  if (colorType !== 6) {
    issues.push({ level: "warn", code: "PNG_NOT_RGBA", msg: `Expected RGBA PNG (colorType 6) for transparent squircle corners, got colorType ${colorType}` });
  }

  return { fileName, type: "png", dimensions: `${width}x${height}`, byteSize: buf.length, issues };
}

/**
 * Validate an SVG icon string.
 */
export function verifyIconSvg(src, { type = "auto", fileName = "icon.svg" } = {}) {
  const issues = [];
  const byteSize = Buffer.byteLength(src, "utf8");

  const svgOpenMatch = src.match(/<svg\b[^>]*>/i);
  if (!svgOpenMatch || !/<\/svg>/i.test(src)) {
    issues.push({ level: "error", code: "MISSING_SVG_ROOT", msg: "Missing <svg> root element or closing </svg>" });
    return { fileName, type: "unknown", byteSize, issues };
  }
  const svgOpen = svgOpenMatch[0];
  issues.push(...checkXmlBalance(src));

  if (!/\bxmlns\s*=\s*["']http:\/\/www\.w3\.org\/2000\/svg["']/i.test(svgOpen)) {
    issues.push({ level: "warn", code: "MISSING_XMLNS", msg: 'Missing xmlns="http://www.w3.org/2000/svg" on <svg>' });
  }

  for (const rule of FORBIDDEN_PATTERNS) {
    if (rule.re.test(src)) issues.push({ level: "error", code: rule.code, msg: rule.msg });
  }
  if (PERSONAL_PATH_RE.test(src)) {
    issues.push({ level: "error", code: "PERSONAL_PATH_LEAK", msg: "Personal absolute filesystem path detected in SVG" });
  }

  const vb = parseViewBox(svgOpen);
  if (!vb || !vb.valid) {
    issues.push({ level: "error", code: vb ? "INVALID_VIEWBOX" : "MISSING_VIEWBOX", msg: vb ? `Invalid viewBox="${vb.raw}"` : "Missing viewBox attribute" });
    return { fileName, type: type === "auto" ? "unknown" : type, byteSize, issues };
  }

  const isSquare = Math.abs(vb.width - vb.height) < 1e-6;
  let resolvedType = type;
  if (resolvedType === "auto") {
    resolvedType = !isSquare ? "showcase" : vb.width <= 64 ? "ui" : "app";
  }

  const body = src.replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, "").replace(/<defs\b[^>]*>[\s\S]*?<\/defs>/gi, "");
  if (!/<(?:path|rect|circle|ellipse|line|polyline|polygon)\b/i.test(body)) {
    issues.push({ level: "error", code: "EMPTY_GEOMETRY", msg: "SVG contains no visible vector geometry elements" });
  }

  if (resolvedType === "ui") {
    if (!isSquare) {
      issues.push({ level: "error", code: "UI_NON_SQUARE", msg: `UI icon viewBox must be square, got ${vb.width}×${vb.height}` });
    } else if (![16, 20, 24].includes(vb.width) || vb.minX !== 0 || vb.minY !== 0) {
      issues.push({ level: "warn", code: "UI_NON_CANONICAL_GRID", msg: `UI icon viewBox "${vb.raw}" differs from canonical 0 0 24 24` });
    }

    const usesStroke = /\bstroke\s*=\s*["'](?!none["'])[^"']+["']/i.test(svgOpen + body);
    const swMatch = (svgOpen + " " + body).match(/\bstroke-width\s*=\s*["'](\d+(?:\.\d+)?)["']/i);
    const strokeWidth = swMatch ? Number(swMatch[1]) : usesStroke ? 1.75 : 0;

    if (usesStroke) {
      if (!/\bstroke-linecap\s*=\s*["']round["']/i.test(src)) {
        issues.push({ level: "warn", code: "UI_MISSING_ROUND_CAP", msg: 'Stroked UI icon should use stroke-linecap="round"' });
      }
      if (!/\bstroke-linejoin\s*=\s*["']round["']/i.test(src)) {
        issues.push({ level: "warn", code: "UI_MISSING_ROUND_JOIN", msg: 'Stroked UI icon should use stroke-linejoin="round"' });
      }
      const hasCurrentColor = /\bstroke\s*=\s*["']currentColor["']/i.test(svgOpen + body);
      const hasCssVar = /\bstroke\s*=\s*["']var\(--/i.test(svgOpen + body);
      if (!hasCurrentColor && !hasCssVar && !/prefers-color-scheme\s*:\s*dark/i.test(src)) {
        issues.push({ level: "warn", code: "UI_HARDCODED_STROKE_COLOR", msg: 'Use stroke="currentColor" (or dual-theme CSS variables) for UI icons' });
      }
    }
    issues.push(...checkUiPrimitiveBounds(body, vb, strokeWidth));
    if (byteSize > 24 * 1024) {
      issues.push({ level: "error", code: "UI_SIZE_EXCEEDED", msg: `UI icon exceeds 24 KB (${(byteSize / 1024).toFixed(1)} KB)` });
    }
  } else if (resolvedType === "app") {
    if (!isSquare) {
      issues.push({ level: "error", code: "APP_NON_SQUARE", msg: `App icon viewBox must be square, got ${vb.width}×${vb.height}` });
    } else if (vb.width < 512 || vb.minX !== 0 || vb.minY !== 0) {
      issues.push({ level: "warn", code: "APP_VIEWBOX_SMALL", msg: `App icon master should use viewBox="0 0 1024 1024", got "${vb.raw}"` });
    }
    if (/<text\b/i.test(body)) {
      issues.push({ level: "warn", code: "APP_RAW_TEXT", msg: "Convert raw <text> in standalone SVG App Icons to outlined paths" });
    }
    if (byteSize > 128 * 1024) {
      issues.push({ level: "error", code: "APP_SIZE_EXCEEDED", msg: `App icon exceeds 128 KB (${(byteSize / 1024).toFixed(1)} KB)` });
    }
  } else if (resolvedType === "showcase") {
    if (!/prefers-color-scheme\s*:\s*dark/i.test(src)) {
      issues.push({ level: "warn", code: "SHOWCASE_NO_DARK_THEME", msg: "Showcase SVG missing @media (prefers-color-scheme: dark)" });
    }
    if (byteSize > 100 * 1024) {
      issues.push({ level: "error", code: "SHOWCASE_SIZE_EXCEEDED", msg: `Showcase SVG exceeds 100 KB (${(byteSize / 1024).toFixed(1)} KB)` });
    }
  }

  return { fileName, type: resolvedType, viewBox: vb.raw, byteSize, issues };
}

function collectTargets(inputs) {
  const out = [];
  for (const input of inputs) {
    const full = path.resolve(input);
    if (!fs.existsSync(full)) continue;
    const stat = fs.statSync(full);
    if (stat.isDirectory()) {
      for (const entry of fs.readdirSync(full).sort()) {
        const sub = path.join(full, entry);
        if (fs.statSync(sub).isDirectory()) {
          if (entry === "node_modules" || entry.startsWith(".")) continue;
          out.push(...collectTargets([sub]));
        } else if (entry.endsWith(".svg") || entry.endsWith(".icon.json") || entry.endsWith(".png")) {
          out.push(sub);
        }
      }
    } else if (full.endsWith(".svg") || full.endsWith(".icon.json") || full.endsWith(".png")) {
      out.push(full);
    }
  }
  return out;
}

function main() {
  const args = process.argv.slice(2);
  let type = "auto";
  let strict = false;
  let parametricOnly = false;
  let jsonOut = false;
  const targets = [];

  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === "--type" && args[i + 1]) type = args[++i];
    else if (a === "--strict") strict = true;
    else if (a === "--parametric") parametricOnly = true;
    else if (a === "--json") jsonOut = true;
    else if (a === "-h" || a === "--help") {
      console.log("Usage: node scripts/verify-icon.mjs <file-or-dir> [...] [--type auto|ui|app|showcase] [--strict] [--parametric] [--json]");
      process.exit(0);
    } else {
      targets.push(a);
    }
  }

  const files = collectTargets(targets.length ? targets : ["examples"]);
  if (files.length === 0) {
    console.error("No icon files (.icon.json / .svg / .png) found.");
    process.exit(1);
  }

  const results = [];
  let errorCount = 0;
  let warnCount = 0;

  for (const file of files) {
    const rel = path.relative(process.cwd(), file) || path.basename(file);
    let res;
    if (file.endsWith(".icon.json")) {
      res = verifyIconSpec(fs.readFileSync(file, "utf8"), { fileName: rel, parametricOnly });
    } else if (file.endsWith(".png")) {
      res = verifyIconPng(fs.readFileSync(file), { fileName: rel });
    } else {
      res = verifyIconSvg(fs.readFileSync(file, "utf8"), { type, fileName: rel });
    }
    results.push(res);

    const errs = res.issues.filter((i) => i.level === "error");
    const warns = res.issues.filter((i) => i.level === "warn");
    errorCount += errs.length;
    warnCount += warns.length;

    if (!jsonOut) {
      if (res.issues.length === 0) {
        console.log(`PASS  [${res.type}] ${rel}`);
      } else {
        console.log(`${errs.length ? "FAIL" : "WARN"}  [${res.type}] ${rel}`);
        for (const issue of res.issues) {
          console.log(`      [${issue.level.toUpperCase()}] ${issue.code}: ${issue.msg}`);
        }
      }
    }
  }

  if (jsonOut) {
    console.log(
      JSON.stringify({ checked: files.length, errors: errorCount, warnings: warnCount, passed: errorCount === 0 && (!strict || warnCount === 0), results }, null, 2)
    );
  } else {
    console.log(`\nSummary: ${files.length} file(s) checked, ${errorCount} error(s), ${warnCount} warning(s).`);
  }

  if (errorCount > 0 || (strict && warnCount > 0)) process.exit(1);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main();
}
