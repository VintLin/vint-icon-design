#!/usr/bin/env node
/**
 * vint-icon SVG icon validator (zero external dependencies).
 *
 * Validates XML structure, viewBox geometry, UI grid/stroke/theme discipline,
 * App icon canvas/legibility conventions, security boundaries, and personal path leaks.
 *
 * Usage:
 *   node scripts/verify-icon.mjs <file-or-dir> [...] [--type auto|ui|app|showcase] [--strict] [--json]
 */

import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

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

const GENERIC_IDS = new Set(["a", "b", "c", "g", "bg", "fg", "grad", "gradient", "shadow", "clip", "mask"]);

/**
 * Parse viewBox="minX minY width height" from an opening <svg ...> tag.
 */
export function parseViewBox(svgOpenTag) {
  const m = svgOpenTag.match(/\bviewBox\s*=\s*["']([^"']+)["']/i);
  if (!m) return null;
  const parts = m[1].trim().split(/[\s,]+/).map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isFinite(n))) {
    return { valid: false, raw: m[1] };
  }
  const [minX, minY, width, height] = parts;
  if (width <= 0 || height <= 0) {
    return { valid: false, raw: m[1] };
  }
  return { valid: true, minX, minY, width, height, raw: m[1] };
}

/**
 * Lightweight XML tag balance & unescaped-entity check (zero dependencies).
 */
export function checkXmlBalance(src) {
  const issues = [];
  const cleaned = src
    .replace(/<\?xml[\s\S]*?\?>/gi, "")
    .replace(/<!DOCTYPE[\s\S]*?>/gi, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<!\[CDATA\[[\s\S]*?\]\]>/g, "");

  // Check unescaped ampersands outside style blocks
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
    issues.push({
      level: "error",
      code: "XML_UNCLOSED_TAG",
      msg: `Unclosed XML tag(s): <${stack.join(">, <")}>`,
    });
  }
  return issues;
}

/**
 * Extract bounding estimates for basic SVG primitives on a 24x24 UI grid.
 * Checks unambiguous attributes (<rect>, <circle>, <ellipse>, <line>) to avoid false positives.
 */
function checkUiPrimitiveBounds(body, vb, strokeWidth) {
  const issues = [];
  const halfStroke = strokeWidth / 2;
  const minBound = vb.minX;
  const maxBoundX = vb.minX + vb.width;
  const maxBoundY = vb.minY + vb.height;
  // Soft safe-margin threshold: strokes should generally stay within [1.5, 22.5] on 24x24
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

    if (ox1 < minBound - 0.1 || oy1 < vb.minY - 0.1 || ox2 > maxBoundX + 0.1 || oy2 > maxBoundY + 0.1) {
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
        msg: `<${kind}> encroaches into the 2px safe margin (${ox1.toFixed(2)},${oy1.toFixed(2)}..${ox2.toFixed(2)},${oy2.toFixed(2)})`,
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
      const noStroke = /\bstroke\s*=\s*["']none["']/i.test(tag);
      inspectBox("rect", x, y, x + w, y + h, !noStroke);
    }
  }

  for (const tag of body.match(/<circle\b[^>]*>/gi) || []) {
    if (/\btransform\s*=/i.test(tag)) continue;
    const cx = numAttr(tag, "cx");
    const cy = numAttr(tag, "cy");
    const r = numAttr(tag, "r");
    if (cx !== null && cy !== null && r !== null) {
      const noStroke = /\bstroke\s*=\s*["']none["']/i.test(tag);
      inspectBox("circle", cx - r, cy - r, cx + r, cy + r, !noStroke);
    }
  }

  for (const tag of body.match(/<line\b[^>]*>/gi) || []) {
    if (/\btransform\s*=/i.test(tag)) continue;
    const x1 = numAttr(tag, "x1");
    const y1 = numAttr(tag, "y1");
    const x2 = numAttr(tag, "x2");
    const y2 = numAttr(tag, "y2");
    if (x1 !== null && y1 !== null && x2 !== null && y2 !== null) {
      inspectBox("line", Math.min(x1, x2), Math.min(y1, y2), Math.max(x1, x2), Math.max(y1, y2), true);
    }
  }

  return issues;
}

/**
 * Pure validation function for an SVG icon string.
 * @param {string} src
 * @param {{ type?: "auto"|"ui"|"app"|"showcase", fileName?: string }} [opts]
 */
export function verifyIconSvg(src, { type = "auto", fileName = "icon.svg" } = {}) {
  const issues = [];
  const byteSize = Buffer.byteLength(src, "utf8");

  const svgOpenMatch = src.match(/<svg\b[^>]*>/i);
  if (!svgOpenMatch || !/<\/svg>/i.test(src)) {
    issues.push({ level: "error", code: "MISSING_SVG_ROOT", msg: "Missing <svg> root element or closing </svg>" });
    return { type: "unknown", byteSize, issues };
  }
  const svgOpen = svgOpenMatch[0];

  // XML balance & unescaped ampersands
  issues.push(...checkXmlBalance(src));

  if (!/\bxmlns\s*=\s*["']http:\/\/www\.w3\.org\/2000\/svg["']/i.test(svgOpen)) {
    issues.push({ level: "warn", code: "MISSING_XMLNS", msg: 'Missing xmlns="http://www.w3.org/2000/svg" on <svg>' });
  }

  // Security & privacy checks
  for (const rule of FORBIDDEN_PATTERNS) {
    if (rule.re.test(src)) {
      issues.push({ level: "error", code: rule.code, msg: rule.msg });
    }
  }
  if (PERSONAL_PATH_RE.test(src)) {
    issues.push({ level: "error", code: "PERSONAL_PATH_LEAK", msg: "Personal absolute filesystem path detected in SVG" });
  }

  // viewBox check
  const vb = parseViewBox(svgOpen);
  if (!vb) {
    issues.push({ level: "error", code: "MISSING_VIEWBOX", msg: "Missing viewBox attribute on <svg>" });
    return { type: type === "auto" ? "unknown" : type, byteSize, issues };
  }
  if (!vb.valid) {
    issues.push({ level: "error", code: "INVALID_VIEWBOX", msg: `Invalid viewBox="${vb.raw}"` });
    return { type: type === "auto" ? "unknown" : type, byteSize, issues };
  }

  const isSquare = Math.abs(vb.width - vb.height) < 1e-6;
  let resolvedType = type;
  if (resolvedType === "auto") {
    if (!isSquare) {
      resolvedType = "showcase";
    } else if (vb.width <= 64) {
      resolvedType = "ui";
    } else {
      resolvedType = "app";
    }
  }

  const body = src.replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, "").replace(/<defs\b[^>]*>[\s\S]*?<\/defs>/gi, "");
  const hasGeometry = /<(?:path|rect|circle|ellipse|line|polyline|polygon)\b/i.test(body);
  if (!hasGeometry) {
    issues.push({ level: "error", code: "EMPTY_GEOMETRY", msg: "SVG contains no visible vector geometry elements" });
  }

  if (resolvedType === "ui") {
    if (!isSquare) {
      issues.push({ level: "error", code: "UI_NON_SQUARE", msg: `UI icon viewBox must be square, got ${vb.width}×${vb.height}` });
    } else if (![16, 20, 24].includes(vb.width) || vb.minX !== 0 || vb.minY !== 0) {
      issues.push({ level: "warn", code: "UI_NON_CANONICAL_GRID", msg: `UI icon viewBox "${vb.raw}" differs from canonical 0 0 24 24 (or 16/20)` });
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
      if (swMatch && (strokeWidth < 1.25 || strokeWidth > 2.5)) {
        issues.push({ level: "warn", code: "UI_STROKE_WEIGHT_RANGE", msg: `UI stroke-width=${strokeWidth} outside recommended 1.5–2 range` });
      }

      const hasCurrentColor = /\bstroke\s*=\s*["']currentColor["']/i.test(svgOpen + body);
      const hasCssVarStroke = /\bstroke\s*=\s*["']var\(--/i.test(svgOpen + body);
      const hasDarkMedia = /prefers-color-scheme\s*:\s*dark/i.test(src);
      if (!hasCurrentColor && !hasCssVarStroke && !hasDarkMedia) {
        issues.push({
          level: "warn",
          code: "UI_HARDCODED_STROKE_COLOR",
          msg: 'Stroked UI icon uses hardcoded stroke color instead of stroke="currentColor" (or dual-theme CSS variables)',
        });
      }
    }

    issues.push(...checkUiPrimitiveBounds(body, vb, strokeWidth));

    if (byteSize > 24 * 1024) {
      issues.push({ level: "error", code: "UI_SIZE_EXCEEDED", msg: `UI icon exceeds 24 KB (${(byteSize / 1024).toFixed(1)} KB)` });
    } else if (byteSize > 12 * 1024) {
      issues.push({ level: "warn", code: "UI_SIZE_LARGE", msg: `UI icon larger than 12 KB (${(byteSize / 1024).toFixed(1)} KB)` });
    }
  } else if (resolvedType === "app") {
    if (!isSquare) {
      issues.push({ level: "error", code: "APP_NON_SQUARE", msg: `App icon viewBox must be square, got ${vb.width}×${vb.height}` });
    } else if (vb.width < 512 || vb.minX !== 0 || vb.minY !== 0) {
      issues.push({ level: "warn", code: "APP_VIEWBOX_SMALL", msg: `App icon master should use viewBox="0 0 1024 1024", got "${vb.raw}"` });
    }

    if (/<text\b/i.test(body)) {
      issues.push({
        level: "warn",
        code: "APP_RAW_TEXT",
        msg: "Raw <text> inside App Icon may shift across platforms; convert letterforms to vector <path> outlines",
      });
    }

    // Warn on collision-prone generic gradient/filter IDs inside <defs>
    const defsMatch = src.match(/<defs\b[^>]*>([\s\S]*?)<\/defs>/i);
    if (defsMatch) {
      const ids = [...defsMatch[1].matchAll(/\bid\s*=\s*["']([^"']+)["']/gi)].map((m) => m[1]);
      const generic = ids.filter((id) => GENERIC_IDS.has(id.toLowerCase()));
      if (generic.length > 0) {
        issues.push({
          level: "warn",
          code: "APP_GENERIC_DEF_ID",
          msg: `Use icon-prefixed <defs> IDs to prevent inline collisions (found: ${generic.join(", ")})`,
        });
      }
    }

    if (byteSize > 128 * 1024) {
      issues.push({ level: "error", code: "APP_SIZE_EXCEEDED", msg: `App icon exceeds 128 KB (${(byteSize / 1024).toFixed(1)} KB)` });
    } else if (byteSize > 64 * 1024) {
      issues.push({ level: "warn", code: "APP_SIZE_LARGE", msg: `App icon larger than 64 KB (${(byteSize / 1024).toFixed(1)} KB)` });
    }
  } else if (resolvedType === "showcase") {
    if (!/prefers-color-scheme\s*:\s*dark/i.test(src)) {
      issues.push({ level: "warn", code: "SHOWCASE_NO_DARK_THEME", msg: "Showcase SVG missing @media (prefers-color-scheme: dark)" });
    }
    if (!/--canvas\b/i.test(src) && !/fill\s*=\s*["']#fff(?:fff)?["']/i.test(src)) {
      issues.push({ level: "warn", code: "SHOWCASE_NO_OPAQUE_CANVAS", msg: "Showcase SVG may lack opaque --canvas background" });
    }
    if (byteSize > 100 * 1024) {
      issues.push({ level: "error", code: "SHOWCASE_SIZE_EXCEEDED", msg: `Showcase SVG exceeds 100 KB (${(byteSize / 1024).toFixed(1)} KB)` });
    }
  }

  return { fileName, type: resolvedType, viewBox: vb.raw, byteSize, issues };
}

function collectSvgs(inputs) {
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
          out.push(...collectSvgs([sub]));
        } else if (entry.endsWith(".svg")) {
          out.push(sub);
        }
      }
    } else if (full.endsWith(".svg")) {
      out.push(full);
    }
  }
  return out;
}

function main() {
  const args = process.argv.slice(2);
  let type = "auto";
  let strict = false;
  let jsonOut = false;
  const targets = [];

  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === "--type" && args[i + 1]) {
      type = args[++i];
    } else if (a === "--strict") {
      strict = true;
    } else if (a === "--json") {
      jsonOut = true;
    } else if (a === "-h" || a === "--help") {
      console.log(
        "Usage: node scripts/verify-icon.mjs <file-or-dir> [...] [--type auto|ui|app|showcase] [--strict] [--json]"
      );
      process.exit(0);
    } else {
      targets.push(a);
    }
  }

  if (!["auto", "ui", "app", "showcase"].includes(type)) {
    console.error(`Invalid --type "${type}". Expected: auto | ui | app | showcase`);
    process.exit(1);
  }

  const files = collectSvgs(targets.length ? targets : ["examples"]);
  if (files.length === 0) {
    console.error("No SVG files found.");
    process.exit(1);
  }

  const results = [];
  let errorCount = 0;
  let warnCount = 0;

  for (const file of files) {
    const src = fs.readFileSync(file, "utf8");
    const rel = path.relative(process.cwd(), file) || path.basename(file);
    const res = verifyIconSvg(src, { type, fileName: rel });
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
      JSON.stringify(
        {
          checked: files.length,
          errors: errorCount,
          warnings: warnCount,
          passed: errorCount === 0 && (!strict || warnCount === 0),
          results,
        },
        null,
        2
      )
    );
  } else {
    console.log(`\nSummary: ${files.length} SVG(s) checked, ${errorCount} error(s), ${warnCount} warning(s).`);
  }

  if (errorCount > 0 || (strict && warnCount > 0)) {
    process.exit(1);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main();
}
