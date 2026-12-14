#!/usr/bin/env node
/**
 * vint-icon-design Figma-faithful layered icon compiler & renderer (zero npm dependencies).
 *
 * Compiles a Figma-faithful `schemaVersion: "2.0"` `.icon.json` node tree into HTML/CSS+SVG
 * with exact Apple Continuous Squircle masking, multi-fill stacks, inside/center/outside strokes,
 * true contour-accurate INNER_SHADOW, DROP_SHADOW, LAYER_BLUR, BACKGROUND_BLUR, and NOISE,
 * then renders a crisp 1024x1024 transparent RGBA PNG via headless Chrome/Chromium.
 * Optionally exports an Apple Icon Composer `.icon/` bundle (`--composer <App.icon>`).
 *
 * Usage:
 *   node scripts/render-icon.mjs <spec.icon.json> --out <icon.png> [--html <preview.html>] [--composer <App.icon>] [--size 1024]
 */

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { compileParametricSpec } from "./material-compiler.mjs";

const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
  "google-chrome",
  "chromium",
  "chromium-browser",
].filter(Boolean);

/**
 * Exact 1024x1024 Apple Continuous Squircle path (diagonal inset 78px = 7.62%,
 * straight tangent at 324px, superellipse n ≈ 4.4).
 */
export const APPLE_SQUIRCLE_PATH_1024 =
  "M 324 0 L 700 0 C 834 0 893 25 946 78 C 999 131 1024 190 1024 324 " +
  "L 1024 700 C 1024 834 999 893 946 946 C 893 999 834 1024 700 1024 " +
  "L 324 1024 C 190 1024 131 999 78 946 C 25 893 0 834 0 700 " +
  "L 0 324 C 0 190 25 131 78 78 C 131 25 190 0 324 0 Z";

export function buildAppleSquirclePath(canvas = 1024, inset = 0) {
  return buildSquircleRectPath(inset, inset, canvas - inset * 2, canvas - inset * 2);
}

export function buildSquircleRectPath(x, y, width, height) {
  const sx = width / 1024;
  const sy = height / 1024;
  const tx = (v) => (x + v * sx).toFixed(2);
  const ty = (v) => (y + v * sy).toFixed(2);
  return [
    `M ${tx(324)} ${ty(0)} L ${tx(700)} ${ty(0)}`,
    `C ${tx(834)} ${ty(0)} ${tx(893)} ${ty(25)} ${tx(946)} ${ty(78)}`,
    `C ${tx(999)} ${ty(131)} ${tx(1024)} ${ty(190)} ${tx(1024)} ${ty(324)}`,
    `L ${tx(1024)} ${ty(700)}`,
    `C ${tx(1024)} ${ty(834)} ${tx(999)} ${ty(893)} ${tx(946)} ${ty(946)}`,
    `C ${tx(893)} ${ty(999)} ${tx(834)} ${ty(1024)} ${tx(700)} ${ty(1024)}`,
    `L ${tx(324)} ${ty(1024)}`,
    `C ${tx(190)} ${ty(1024)} ${tx(131)} ${ty(999)} ${tx(78)} ${ty(946)}`,
    `C ${tx(25)} ${ty(893)} ${tx(0)} ${ty(834)} ${tx(0)} ${ty(700)}`,
    `L ${tx(0)} ${ty(324)}`,
    `C ${tx(0)} ${ty(190)} ${tx(25)} ${ty(131)} ${tx(78)} ${ty(78)}`,
    `C ${tx(131)} ${ty(25)} ${tx(190)} ${ty(0)} ${tx(324)} ${ty(0)} Z`,
  ].join(" ");
}

function findChrome() {
  for (const c of CHROME_CANDIDATES) {
    if (c.startsWith("/")) {
      if (fs.existsSync(c)) return c;
    } else {
      try {
        execFileSync("which", [c], { stdio: "ignore" });
        return c;
      } catch {}
    }
  }
  return null;
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function parseColorAlpha(colorStr) {
  if (!colorStr) return { color: "#000000", opacity: 1 };
  const m = String(colorStr).match(/^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)$/i);
  if (m) {
    return {
      color: `rgb(${m[1]}, ${m[2]}, ${m[3]})`,
      opacity: m[4] !== undefined ? Number(m[4]) : 1,
    };
  }
  return { color: colorStr, opacity: 1 };
}

function formatOffset(offset) {
  if (typeof offset === "number") return `${(offset * 100).toFixed(1)}%`;
  return String(offset);
}

function fillToCss(fill) {
  if (!fill) return "transparent";
  if (typeof fill === "string") return fill;
  if (fill.type === "SOLID") return fill.color || "transparent";
  if (fill.type === "GRADIENT_LINEAR") {
    const angle = fill.angle ?? 180;
    const stops = (fill.stops || []).map((s) => `${s.color} ${formatOffset(s.offset)}`).join(", ");
    return `linear-gradient(${angle}deg, ${stops})`;
  }
  if (fill.type === "GRADIENT_RADIAL") {
    const cx = typeof fill.cx === "number" ? `${(fill.cx * 100).toFixed(1)}%` : fill.cx || "50%";
    const cy = typeof fill.cy === "number" ? `${(fill.cy * 100).toFixed(1)}%` : fill.cy || "50%";
    const stops = (fill.stops || []).map((s) => `${s.color} ${formatOffset(s.offset)}`).join(", ");
    return `radial-gradient(circle at ${cx} ${cy}, ${stops})`;
  }
  if (fill.type === "GRADIENT_ANGULAR") {
    const from = fill.fromAngle ?? 0;
    const cx = typeof fill.cx === "number" ? `${(fill.cx * 100).toFixed(1)}%` : fill.cx || "50%";
    const cy = typeof fill.cy === "number" ? `${(fill.cy * 100).toFixed(1)}%` : fill.cy || "50%";
    const stops = (fill.stops || []).map((s) => `${s.color} ${formatOffset(s.offset)}`).join(", ");
    return `conic-gradient(from ${from}deg at ${cx} ${cy}, ${stops})`;
  }
  return "transparent";
}

function buildSvgFillDef(fill, id) {
  if (!fill || fill.type === "SOLID") return { def: "", ref: fill?.color || "none" };
  if (fill.type === "GRADIENT_LINEAR") {
    const rad = (((fill.angle ?? 180) - 90) * Math.PI) / 180;
    const x1 = (0.5 - Math.cos(rad) * 0.5) * 100;
    const y1 = (0.5 - Math.sin(rad) * 0.5) * 100;
    const x2 = (0.5 + Math.cos(rad) * 0.5) * 100;
    const y2 = (0.5 + Math.sin(rad) * 0.5) * 100;
    const stops = (fill.stops || [])
      .map((s) => {
        const p = parseColorAlpha(s.color);
        return `<stop offset="${formatOffset(s.offset)}" stop-color="${p.color}" stop-opacity="${p.opacity}" />`;
      })
      .join("");
    return {
      def: `<linearGradient id="${id}" x1="${x1.toFixed(1)}%" y1="${y1.toFixed(1)}%" x2="${x2.toFixed(1)}%" y2="${y2.toFixed(1)}%">${stops}</linearGradient>`,
      ref: `url(#${id})`,
    };
  }
  if (fill.type === "GRADIENT_RADIAL") {
    const cx = typeof fill.cx === "number" ? `${(fill.cx * 100).toFixed(1)}%` : fill.cx || "50%";
    const cy = typeof fill.cy === "number" ? `${(fill.cy * 100).toFixed(1)}%` : fill.cy || "50%";
    const r = typeof fill.r === "number" ? `${(fill.r * 100).toFixed(1)}%` : fill.r || "50%";
    const stops = (fill.stops || [])
      .map((s) => {
        const p = parseColorAlpha(s.color);
        return `<stop offset="${formatOffset(s.offset)}" stop-color="${p.color}" stop-opacity="${p.opacity}" />`;
      })
      .join("");
    return {
      def: `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}">${stops}</radialGradient>`,
      ref: `url(#${id})`,
    };
  }
  return { def: "", ref: "none" };
}

function buildNoiseFilterSvg(nz, id) {
  const mode = nz.mode || "mono";
  const freq = nz.frequency ?? 0.85;
  const oct = nz.octaves ?? 3;
  const c = Number(nz.contrast ?? 1.8);
  const intercept = ((1 - c) / 2).toFixed(3);

  if (mode === "multi") {
    return (
      `<filter id="${id}" x="0%" y="0%" width="100%" height="100%">` +
      `<feTurbulence type="fractalNoise" baseFrequency="${freq}" numOctaves="${oct}" stitchTiles="stitch" />` +
      `<feComponentTransfer>` +
      `<feFuncR type="linear" slope="${c}" intercept="${intercept}" />` +
      `<feFuncG type="linear" slope="${c}" intercept="${intercept}" />` +
      `<feFuncB type="linear" slope="${c}" intercept="${intercept}" />` +
      `</feComponentTransfer>` +
      `</filter>`
    );
  }

  if (mode === "duo") {
    const c1 = parseHexRgb01(nz.color1 || "#FFFFFF");
    const c2 = parseHexRgb01(nz.color2 || "#000000");
    return (
      `<filter id="${id}" x="0%" y="0%" width="100%" height="100%">` +
      `<feTurbulence type="fractalNoise" baseFrequency="${freq}" numOctaves="${oct}" stitchTiles="stitch" />` +
      `<feColorMatrix type="saturate" values="0" />` +
      `<feComponentTransfer>` +
      `<feFuncR type="table" tableValues="${c2.r} ${c1.r}" />` +
      `<feFuncG type="table" tableValues="${c2.g} ${c1.g}" />` +
      `<feFuncB type="table" tableValues="${c2.b} ${c1.b}" />` +
      `</feComponentTransfer>` +
      `</filter>`
    );
  }

  // Default: mono
  return (
    `<filter id="${id}" x="0%" y="0%" width="100%" height="100%">` +
    `<feTurbulence type="fractalNoise" baseFrequency="${freq}" numOctaves="${oct}" stitchTiles="stitch" />` +
    `<feColorMatrix type="saturate" values="0" />` +
    `<feComponentTransfer>` +
    `<feFuncR type="linear" slope="${c}" intercept="${intercept}" />` +
    `<feFuncG type="linear" slope="${c}" intercept="${intercept}" />` +
    `<feFuncB type="linear" slope="${c}" intercept="${intercept}" />` +
    `</feComponentTransfer>` +
    `</filter>`
  );
}

function parseHexRgb01(hex) {
  const m = String(hex || "#FFFFFF").trim().match(/^#([0-9a-f]{6})$/i);
  if (!m) return { r: "1.000", g: "1.000", b: "1.000" };
  return {
    r: (parseInt(m[1].slice(0, 2), 16) / 255).toFixed(3),
    g: (parseInt(m[1].slice(2, 4), 16) / 255).toFixed(3),
    b: (parseInt(m[1].slice(4, 6), 16) / 255).toFixed(3),
  };
}

function shapeGeometrySvg(node) {
  const x = node.x ?? 0;
  const y = node.y ?? 0;
  const w = node.width ?? 1024;
  const h = node.height ?? 1024;
  if (node.type === "path") {
    return `<path d="${node.d || ""}" fill-rule="${node.fillRule || "nonzero"}" />`;
  }
  if (node.type === "squircle") {
    return `<path d="${buildSquircleRectPath(x, y, w, h)}" />`;
  }
  if (node.type === "ellipse") {
    const cx = node.cx ?? x + w / 2;
    const cy = node.cy ?? y + h / 2;
    const rx = node.rx ?? w / 2;
    const ry = node.ry ?? h / 2;
    return `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" />`;
  }
  // rect
  const r = Array.isArray(node.cornerRadius) ? node.cornerRadius[0] : node.cornerRadius ?? 0;
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" ry="${r}" />`;
}

/**
 * Render a single Figma-schema node (and its children) into HTML/SVG markup.
 */
function renderNode(node, canvas, uidRef) {
  if (!node || node.visible === false) return "";
  const uid = () => `v${++uidRef.count}`;

  const opacity = node.opacity ?? 1;
  const blendMode = node.blendMode || "normal";
  const rotation = node.rotation ?? 0;
  const effects = Array.isArray(node.effects) ? node.effects : [];
  const fills = Array.isArray(node.fills) ? node.fills : [];
  const strokes = Array.isArray(node.strokes) ? node.strokes : [];

  const dropShadows = effects.filter((e) => e && e.type === "DROP_SHADOW" && e.visible !== false);
  const innerShadows = effects.filter((e) => e && e.type === "INNER_SHADOW" && e.visible !== false);
  const layerBlurs = effects.filter((e) => e && e.type === "LAYER_BLUR" && e.visible !== false);
  const bgBlurs = effects.filter((e) => e && e.type === "BACKGROUND_BLUR" && e.visible !== false);
  const progBlurs = effects.filter((e) => e && e.type === "PROGRESSIVE_BLUR" && e.visible !== false);
  const noises = effects.filter((e) => e && e.type === "NOISE" && e.visible !== false);
  const textures = effects.filter((e) => e && e.type === "TEXTURE" && e.visible !== false);

  const filterParts = [];
  for (const b of layerBlurs) {
    filterParts.push(`blur(${((b.radius ?? 8) / 2).toFixed(2)}px)`);
  }
  for (const ds of dropShadows) {
    filterParts.push(`drop-shadow(${ds.x ?? 0}px ${ds.y ?? 8}px ${((ds.blur ?? 12) / 2).toFixed(2)}px ${ds.color || "rgba(0,0,0,0.25)"})`);
  }
  // Compute Figma-consistent transform-origin (center of the node's own bounding box)
  const cxOrigin =
    node.type === "ellipse"
      ? node.cx ?? (node.x ?? 0) + (node.width ?? canvas) / 2
      : node.type === "path" || node.type === "group"
      ? canvas / 2
      : (node.x ?? 0) + (node.width ?? canvas) / 2;
  const cyOrigin =
    node.type === "ellipse"
      ? node.cy ?? (node.y ?? 0) + (node.height ?? canvas) / 2
      : node.type === "path" || node.type === "group"
      ? canvas / 2
      : (node.y ?? 0) + (node.height ?? canvas) / 2;
  const wrapperFilter = filterParts.length ? `filter:${filterParts.join(" ")};` : "";
  const wrapperTransform = rotation ? `transform:rotate(${rotation}deg); transform-origin:${cxOrigin}px ${cyOrigin}px;` : "";
  const wrapperStyle = `opacity:${opacity}; mix-blend-mode:${blendMode}; ${wrapperFilter} ${wrapperTransform}`;

  if (node.type === "group") {
    const children = Array.isArray(node.children) ? node.children : [];
    // Handle Figma mask group: if first child has isMask: true, clip subsequent siblings by it
    const maskIdx = children.findIndex((c) => c && c.isMask === true);
    let inner = "";
    let extraDefs = "";
    let clipCss = "";

    if (maskIdx !== -1) {
      const maskNode = children[maskIdx];
      const clipId = `mask-${uid()}`;
      extraDefs = `<svg width="0" height="0" style="position:absolute"><defs><clipPath id="${clipId}" clipPathUnits="userSpaceOnUse">${shapeGeometrySvg(maskNode)}</clipPath></defs></svg>`;
      clipCss = `clip-path:url(#${clipId}); -webkit-clip-path:url(#${clipId});`;
      const before = children.slice(0, maskIdx).map((c) => renderNode(c, canvas, uidRef)).join("\n");
      const masked = children.slice(maskIdx).map((c) => renderNode({ ...c, isMask: false }, canvas, uidRef)).join("\n");
      inner = `${before}${extraDefs}<div class="node-layer" style="${clipCss}">${masked}</div>`;
    } else {
      inner = children.map((c) => renderNode(c, canvas, uidRef)).join("\n");
    }

    const gx = node.x ?? 0;
    const gy = node.y ?? 0;
    const gw = node.width ?? canvas;
    const gh = node.height ?? canvas;
    const clipOverflow = node.clipContent ? `overflow:hidden; left:${gx}px; top:${gy}px; width:${gw}px; height:${gh}px;` : "";
    return `<div class="node-layer" style="${clipOverflow} ${wrapperStyle}">${inner}</div>`;
  }

  if (node.type === "text") {
    const x = node.x ?? 0;
    const y = node.y ?? 0;
    const w = node.width ?? canvas;
    const h = node.height ?? canvas;
    const color = fills[0]?.color || "#FFFFFF";
    const fontFamily = node.fontFamily || '"SF Pro Display", -apple-system, BlinkMacSystemFont, "Inter", sans-serif';
    return `<div class="node-text" style="
      left:${x}px; top:${y}px; width:${w}px; height:${h}px;
      font-family:${fontFamily};
      font-size:${node.fontSize ?? 420}px;
      font-weight:${node.fontWeight ?? 700};
      letter-spacing:${node.letterSpacing ?? "-0.03em"};
      color:${color};
      ${wrapperStyle}
    ">${escapeHtml(node.content || "")}</div>`;
  }

  // Geometric nodes with BACKGROUND_BLUR, PROGRESSIVE_BLUR, or GRADIENT_ANGULAR (works on rect, squircle, ellipse, AND arbitrary path!)
  const hasAngularFill = fills.some((f) => f && f.type === "GRADIENT_ANGULAR" && f.visible !== false);
  const needsHtmlCompositor =
    ["rect", "squircle", "ellipse", "path"].includes(node.type) &&
    (bgBlurs.length > 0 || progBlurs.length > 0 || hasAngularFill);

  if (needsHtmlCompositor) {
    const isPath = node.type === "path";
    const isEllipse = node.type === "ellipse";
    const w = isPath ? canvas : isEllipse && node.rx !== undefined ? node.rx * 2 : node.width ?? canvas;
    const h = isPath ? canvas : isEllipse && node.ry !== undefined ? node.ry * 2 : node.height ?? canvas;
    const x = isPath ? 0 : isEllipse && node.cx !== undefined ? node.cx - w / 2 : node.x ?? 0;
    const y = isPath ? 0 : isEllipse && node.cy !== undefined ? node.cy - h / 2 : node.y ?? 0;
    const bgBlur = bgBlurs[bgBlurs.length - 1];
    const progBlur = progBlurs[progBlurs.length - 1];
    const br =
      node.type === "ellipse"
        ? "50%"
        : Array.isArray(node.cornerRadius)
        ? node.cornerRadius.map((v) => `${v}px`).join(" ")
        : `${node.cornerRadius ?? 0}px`;

    const bgLayers = fills
      .filter((f) => f && f.visible !== false)
      .map((f) => {
        const fOp = f.opacity ?? 1;
        const fBm = f.blendMode || "normal";
        return `<div style="position:absolute;inset:0;background:${fillToCss(f)};opacity:${fOp};mix-blend-mode:${fBm};"></div>`;
      });

    // Support NOISE directly inside frosted glass / angular-gradient nodes
    const glassNoiseLayers = noises.map((nz) => {
      const nId = `gnz-${uid()}`;
      return `<svg style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none;opacity:${nz.opacity ?? 0.06};mix-blend-mode:${nz.blendMode || "overlay"};" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><defs>${buildNoiseFilterSvg(nz, nId)}</defs><rect width="${w}" height="${h}" filter="url(#${nId})" /></svg>`;
    });

    // Optional Progressive Background Blur ramp overlay
    const progLayer = progBlur
      ? `<div style="position:absolute;inset:0;backdrop-filter:blur(${((progBlur.endRadius ?? 32) / 2).toFixed(2)}px) saturate(${progBlur.saturate ?? 135}%);-webkit-backdrop-filter:blur(${((progBlur.endRadius ?? 32) / 2).toFixed(2)}px) saturate(${progBlur.saturate ?? 135}%);mask-image:linear-gradient(${progBlur.angle ?? 180}deg, transparent 0%, black 100%);-webkit-mask-image:linear-gradient(${progBlur.angle ?? 180}deg, transparent 0%, black 100%);pointer-events:none;"></div>`
      : "";

    // Support both solid AND gradient strokes (including on arbitrary paths & squircles!) via inline SVG overlay
    const strokeOverlays = strokes
      .filter((st) => st && st.visible !== false)
      .map((st) => {
        const sId = `gst-${uid()}`;
        const localNode = isPath
          ? node
          : isEllipse
          ? { ...node, x: 0, y: 0, width: w, height: h, cx: w / 2, cy: h / 2, rx: w / 2, ry: h / 2 }
          : { ...node, x: 0, y: 0, width: w, height: h };
        const geom = shapeGeometrySvg(localNode);
        let sDef = "";
        let sRef = st.color || "rgba(255,255,255,0.45)";
        if (st.gradient) {
          const built = buildSvgFillDef(st.gradient, sId);
          sDef = built.def;
          sRef = built.ref;
        }
        const width = st.width ?? 1.5;
        const dashAttr = Array.isArray(st.dashPattern) && st.dashPattern.length ? ` stroke-dasharray="${st.dashPattern.join(" ")}"` : "";
        const sw = (st.align || "inside") === "inside" ? width * 2 : width;
        return `<svg style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none;" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><defs>${sDef}</defs>${geom.replace(/\/>$/, ` fill="none" stroke="${sRef}" stroke-width="${sw}" stroke-opacity="${st.opacity ?? 1}"${dashAttr} />`)}</svg>`;
      });

    const boxShadows = [
      ...(!isPath ? dropShadows.map((s) => `${s.x ?? 0}px ${s.y ?? 8}px ${s.blur ?? 16}px ${s.spread ?? 0}px ${s.color || "rgba(0,0,0,0.25)"}`) : []),
      ...(!isPath ? innerShadows.map((s) => `inset ${s.x ?? 0}px ${s.y ?? 4}px ${s.blur ?? 12}px ${s.spread ?? 0}px ${s.color || "rgba(255,255,255,0.3)"}`) : []),
    ];

    const needsSvgClip = node.type === "squircle" || isPath;
    const clipNodeId = needsSvgClip ? `gcl-${uid()}` : null;
    const clipGeom = isPath ? shapeGeometrySvg(node) : buildSquircleRectPath(0, 0, w, h);
    const clipDefs = clipNodeId
      ? `<svg width="0" height="0" style="position:absolute"><defs><clipPath id="${clipNodeId}" clipPathUnits="userSpaceOnUse">${isPath ? clipGeom : `<path d="${clipGeom}" />`}</clipPath></defs></svg>`
      : "";
    const clipCss = clipNodeId ? `clip-path:url(#${clipNodeId}); -webkit-clip-path:url(#${clipNodeId});` : `border-radius:${br};`;
    const baseBlurCss = bgBlur
      ? `backdrop-filter:blur(${((bgBlur.radius ?? 24) / 2).toFixed(2)}px) saturate(${bgBlur.saturate ?? 135}%);-webkit-backdrop-filter:blur(${((bgBlur.radius ?? 24) / 2).toFixed(2)}px) saturate(${bgBlur.saturate ?? 135}%);`
      : "";
    const pathShadowFilter = isPath && dropShadows.length
      ? `filter:${dropShadows.map((ds) => `drop-shadow(${ds.x ?? 0}px ${ds.y ?? 8}px ${((ds.blur ?? 12) / 2).toFixed(2)}px ${ds.color || "rgba(0,0,0,0.25)"})`).join(" ")};`
      : "";
    const glassRot = rotation ? `transform:rotate(${rotation}deg);` : "";

    return `${clipDefs}<div class="node-glass" style="
      left:${x}px; top:${y}px; width:${w}px; height:${h}px;
      ${clipCss}
      box-shadow:${boxShadows.length ? boxShadows.join(", ") : "none"};
      ${pathShadowFilter}
      ${baseBlurCss}
      opacity:${opacity}; mix-blend-mode:${blendMode}; ${glassRot}
    ">${progLayer}${bgLayers.join("")}${glassNoiseLayers.join("")}${strokeOverlays.join("")}</div>`;
  }

  // Precision SVG vector rendering (supports exact contour INNER_SHADOW, multi-fill stack, inside/center/outside strokes, clipped NOISE)
  const defs = [];
  const body = [];
  const shapeId = `sh-${uid()}`;
  const clipId = `cl-${uid()}`;
  const geomMarkup = shapeGeometrySvg(node).replace(/^<(\w+)/, `<$1 id="${shapeId}"`);
  defs.push(geomMarkup);
  defs.push(`<clipPath id="${clipId}" clipPathUnits="userSpaceOnUse"><use href="#${shapeId}" /></clipPath>`);

  // 1. Ordered fills[]
  for (const fill of fills) {
    if (fill.visible === false) continue;
    const fId = `fl-${uid()}`;
    const { def, ref } = buildSvgFillDef(fill, fId);
    if (def) defs.push(def);
    const fOp = fill.opacity ?? 1;
    const fBm = fill.blendMode || "normal";
    body.push(`<use href="#${shapeId}" fill="${ref}" fill-opacity="${fOp}" style="mix-blend-mode:${fBm}" />`);
  }

  // 2. Clipped NOISE effect(s) (mono | duo | multi)
  for (const nz of noises) {
    const nId = `nz-${uid()}`;
    defs.push(buildNoiseFilterSvg(nz, nId));
    body.push(
      `<rect x="0" y="0" width="${canvas}" height="${canvas}" filter="url(#${nId})" clip-path="url(#${clipId})" opacity="${nz.opacity ?? 0.06}" style="mix-blend-mode:${nz.blendMode || "overlay"}" />`
    );
  }

  // 2b. Optional Figma TEXTURE displacement effect
  let texFilterAttr = "";
  if (textures.length > 0) {
    const tex = textures[textures.length - 1];
    const tId = `tx-${uid()}`;
    defs.push(
      `<filter id="${tId}" x="-5%" y="-5%" width="110%" height="110%">` +
        `<feTurbulence type="fractalNoise" baseFrequency="${tex.frequency ?? 0.04}" numOctaves="${tex.octaves ?? 2}" result="disp" />` +
        `<feDisplacementMap in="SourceGraphic" in2="disp" scale="${tex.scale ?? 4}" xChannelSelector="R" yChannelSelector="G" />` +
        `</filter>`
    );
    texFilterAttr = ` filter="url(#${tId})"`;
  }

  // 3. True contour-accurate Figma INNER_SHADOW effect(s)
  for (const is of innerShadows) {
    const isId = `is-${uid()}`;
    const col = parseColorAlpha(is.color || "rgba(0,0,0,0.25)");
    const stdDev = ((is.blur ?? 16) / 2).toFixed(2);
    const spread = Number(is.spread ?? 0);
    const morph =
      spread > 0
        ? `<feMorphology operator="erode" radius="${spread}" in="SourceAlpha" result="morphed" />`
        : spread < 0
        ? `<feMorphology operator="dilate" radius="${Math.abs(spread)}" in="SourceAlpha" result="morphed" />`
        : "";
    const alphaIn = spread !== 0 ? "morphed" : "SourceAlpha";
    defs.push(
      `<filter id="${isId}" x="-25%" y="-25%" width="150%" height="150%">` +
        morph +
        `<feComponentTransfer in="${alphaIn}" result="inv"><feFuncA type="table" tableValues="1 0" /></feComponentTransfer>` +
        `<feGaussianBlur in="inv" stdDeviation="${stdDev}" result="blurred" />` +
        `<feOffset in="blurred" dx="${is.x ?? 0}" dy="${is.y ?? 0}" result="shifted" />` +
        `<feFlood flood-color="${col.color}" flood-opacity="${col.opacity}" result="flood" />` +
        `<feComposite in="flood" in2="shifted" operator="in" result="colored" />` +
        `<feComposite in="colored" in2="SourceAlpha" operator="in" />` +
        `</filter>`
    );
    body.push(
      `<use href="#${shapeId}" fill="#000000" filter="url(#${isId})" style="mix-blend-mode:${is.blendMode || "normal"}" />`
    );
  }

  // 4. Strokes[] with Figma inside/center/outside alignment
  for (const st of strokes) {
    if (st.visible === false) continue;
    const align = st.align || "inside";
    const width = st.width ?? 1.5;
    const stOp = st.opacity ?? 1;
    let strokeRef = st.color || "#000000";
    if (st.gradient) {
      const sgId = `sg-${uid()}`;
      const { def, ref } = buildSvgFillDef(st.gradient, sgId);
      if (def) defs.push(def);
      strokeRef = ref;
    }
    const dashAttr = Array.isArray(st.dashPattern) && st.dashPattern.length ? ` stroke-dasharray="${st.dashPattern.join(" ")}"` : "";
    const capAttr = st.linecap ? ` stroke-linecap="${st.linecap}"` : "";
    const joinAttr = st.linejoin ? ` stroke-linejoin="${st.linejoin}"` : "";
    if (align === "inside") {
      // Double width + clip to shape interior = exact Figma inside stroke
      body.push(
        `<use href="#${shapeId}" fill="none" stroke="${strokeRef}" stroke-width="${width * 2}" stroke-opacity="${stOp}"${dashAttr}${capAttr}${joinAttr} clip-path="url(#${clipId})" />`
      );
    } else {
      body.push(
        `<use href="#${shapeId}" fill="none" stroke="${strokeRef}" stroke-width="${width}" stroke-opacity="${stOp}"${dashAttr}${capAttr}${joinAttr} />`
      );
    }
  }

  return `<svg class="node-svg" viewBox="0 0 ${canvas} ${canvas}" width="${canvas}" height="${canvas}" style="${wrapperStyle}">
    <defs>${defs.join("")}</defs>
    <g${texFilterAttr}>${body.join("\n")}</g>
  </svg>`;
}

/**
 * Compile a Figma-faithful `schemaVersion: "2.0"` `.icon.json` tree into HTML.
 */
export function compileIconHtml(rawSpec) {
  const spec = compileParametricSpec(rawSpec);
  const canvas = Number(spec.canvas || 1024);
  const mask = spec.mask || { shape: "apple-squircle", inset: 0 };
  const inset = Number(mask.inset || 0);
  const maskPath = buildAppleSquirclePath(canvas, inset);

  let clipCss = "none";
  if (mask.shape === "apple-squircle") {
    clipCss = "url(#vint-root-mask)";
  } else if (mask.shape === "rounded-rect") {
    const rx = mask.rx ?? Math.round((canvas - inset * 2) * 0.224);
    clipCss = `inset(${inset}px round ${rx}px)`;
  } else if (mask.shape === "circle") {
    clipCss = `circle(${(canvas - inset * 2) / 2}px at 50% 50%)`;
  }

  const uidRef = { count: 0 };
  const children = Array.isArray(spec.children) ? spec.children : [];
  const renderedChildren = children.map((child) => renderNode(child, canvas, uidRef)).join("\n");

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(spec.name || "vint-icon-design")}</title>
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  html, body { width: ${canvas}px; height: ${canvas}px; background: transparent; overflow: hidden; }
  .root-mask {
    position: relative;
    width: ${canvas}px;
    height: ${canvas}px;
    clip-path: ${clipCss};
    -webkit-clip-path: ${clipCss};
    background: transparent;
  }
  .node-layer, .node-svg { position: absolute; inset: 0; width: ${canvas}px; height: ${canvas}px; pointer-events: none; }
  .node-glass { position: absolute; overflow: hidden; }
  .node-text { position: absolute; display: flex; align-items: center; justify-content: center; line-height: 1; user-select: none; }
</style>
</head>
<body>
  <svg width="0" height="0" style="position:absolute">
    <defs>
      <clipPath id="vint-root-mask" clipPathUnits="userSpaceOnUse">
        <path d="${maskPath}" />
      </clipPath>
    </defs>
  </svg>
  <div class="root-mask">
    ${renderedChildren}
  </div>
</body>
</html>
`;
}

function hexToExtendedSrgb(hex) {
  const m = String(hex || "#FFFFFF").trim().match(/^#([0-9a-f]{6})$/i);
  if (!m) return "extended-srgb:1.00000,1.00000,1.00000,1.00000";
  const r = (parseInt(m[1].slice(0, 2), 16) / 255).toFixed(5);
  const g = (parseInt(m[1].slice(2, 4), 16) / 255).toFixed(5);
  const b = (parseInt(m[1].slice(4, 6), 16) / 255).toFixed(5);
  return `extended-srgb:${r},${g},${b},1.00000`;
}

/**
 * Export an Apple Icon Composer `.icon/` bundle (`icon.json` + `Assets/*.svg`) from a v2 `.icon.json` tree.
 * Keeps source SVG layers clean and unmasked so Apple Icon Composer can apply system Liquid Glass & appearances.
 */
export function exportIconComposerBundle(rawSpec, outBundleDir) {
  const spec = compileParametricSpec(rawSpec);
  const bundleDir = path.resolve(outBundleDir);
  const assetsDir = path.join(bundleDir, "Assets");
  fs.mkdirSync(assetsDir, { recursive: true });

  const canvas = Number(spec.canvas || 1024);
  const children = Array.isArray(spec.children) ? spec.children : [];

  // Extract background fill from first full-bleed background node if present
  let rootFill = { solid: "extended-srgb:0.12000,0.12000,0.13000,1.00000" };
  let startIdx = 0;
  const first = children[0];
  if (first && (first.type === "rect" || first.type === "squircle") && (first.width ?? canvas) >= canvas && (first.height ?? canvas) >= canvas) {
    const f0 = (first.fills || [])[0];
    if (f0?.type === "SOLID") {
      rootFill = { solid: hexToExtendedSrgb(f0.color) };
      startIdx = 1;
    } else if (f0?.type === "GRADIENT_LINEAR" && f0.stops?.length >= 2) {
      rootFill = {
        "linear-gradient": [
          hexToExtendedSrgb(f0.stops[0].color),
          hexToExtendedSrgb(f0.stops[f0.stops.length - 1].color),
        ],
      };
      startIdx = 1;
    }
  }

  const layers = [];
  let idx = 1;
  for (const node of children.slice(startIdx)) {
    if (!node || node.visible === false || node.type === "text" || node.type === "group") continue;
    const slug = String(node.id || `layer-${idx}`).replace(/[^a-z0-9_-]/gi, "-").toLowerCase();
    const fileName = `${String(idx).padStart(2, "0")}-${slug}.svg`;
    const f0 = (node.fills || [])[0];
    const fillAttr = f0?.type === "SOLID" ? f0.color : f0?.stops?.[0]?.color || "#FFFFFF";
    const geom = shapeGeometrySvg(node).replace(/\/>$/, ` fill="${fillAttr}" />`);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${canvas}" height="${canvas}" viewBox="0 0 ${canvas} ${canvas}">\n  ${geom}\n</svg>\n`;
    fs.writeFileSync(path.join(assetsDir, fileName), svg, "utf8");
    layers.push({
      "image-name": fileName,
      name: node.name || slug,
      hidden: false,
      position: { scale: 1, "translation-in-points": [0, 0] },
    });
    idx++;
  }

  const iconJson = {
    "color-space-for-untagged-svg-colors": "display-p3",
    fill: rootFill,
    groups: [
      {
        "blend-mode": "normal",
        hidden: false,
        lighting: "individual",
        name: spec.name || "foreground",
        position: { scale: 1, "translation-in-points": [0, 0] },
        layers,
      },
    ],
    "supported-platforms": {
      circles: ["watchOS"],
      squares: "shared",
    },
  };

  fs.writeFileSync(path.join(bundleDir, "icon.json"), JSON.stringify(iconJson, null, 2) + "\n", "utf8");
  return { bundleDir, layers: layers.map((l) => l["image-name"]) };
}

/**
 * Render a `.icon.json` spec to PNG (and optional HTML / Apple `.icon` bundle).
 */
export function renderIcon({ specPath, outPng, outHtml = null, composerDir = null, size = null }) {
  const resolvedSpec = path.resolve(specPath);
  if (!fs.existsSync(resolvedSpec)) throw new Error(`Icon spec not found: ${specPath}`);
  const spec = JSON.parse(fs.readFileSync(resolvedSpec, "utf8"));
  const canvas = Number(size || spec.canvas || 1024);
  const html = compileIconHtml({ ...spec, canvas });

  if (outHtml) {
    const htmlDest = path.resolve(outHtml);
    fs.mkdirSync(path.dirname(htmlDest), { recursive: true });
    fs.writeFileSync(htmlDest, html, "utf8");
  }

  let composerRes = null;
  if (composerDir) {
    composerRes = exportIconComposerBundle(spec, composerDir);
  }

  if (!outPng) return { htmlOnly: true, outHtml, composer: composerRes };

  const chrome = findChrome();
  if (!chrome) {
    throw new Error("Headless Chrome/Chromium not found. Install Google Chrome/Chromium or set CHROME_PATH.");
  }

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "vint-icon-design-render-"));
  try {
    const tmpHtml = path.join(tmpDir, "icon.html");
    fs.writeFileSync(tmpHtml, html, "utf8");
    const pngDest = path.resolve(outPng);
    fs.mkdirSync(path.dirname(pngDest), { recursive: true });

    execFileSync(
      chrome,
      [
        "--headless=new",
        "--disable-gpu",
        "--no-first-run",
        "--default-background-color=00000000",
        "--force-device-scale-factor=1",
        `--window-size=${canvas},${canvas}`,
        `--screenshot=${pngDest}`,
        `file://${tmpHtml}`,
      ],
      { stdio: "ignore", timeout: 20000 }
    );
    return { outPng: pngDest, outHtml: outHtml ? path.resolve(outHtml) : null, composer: composerRes, canvas };
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

function main() {
  const args = process.argv.slice(2);
  let specPath = null;
  let outPng = null;
  let outHtml = null;
  let composerDir = null;
  let size = null;

  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === "--out" && args[i + 1]) outPng = args[++i];
    else if (a === "--html" && args[i + 1]) outHtml = args[++i];
    else if (a === "--composer" && args[i + 1]) composerDir = args[++i];
    else if (a === "--size" && args[i + 1]) size = Number(args[++i]);
    else if (a === "-h" || a === "--help") {
      console.log(
        "Usage: node scripts/render-icon.mjs <spec.icon.json> --out <icon.png> [--html <preview.html>] [--composer <App.icon>] [--size 1024]"
      );
      process.exit(0);
    } else if (!a.startsWith("-")) {
      specPath = a;
    }
  }

  if (!specPath) {
    console.error("Missing <spec.icon.json> argument.");
    process.exit(1);
  }
  if (!outPng && !outHtml && !composerDir) {
    outPng = specPath.replace(/\.icon\.json$/i, ".png");
  }

  try {
    const res = renderIcon({ specPath, outPng, outHtml, composerDir, size });
    if (res.outPng) console.log(`RENDERED ${path.basename(specPath)} → ${outPng} (${res.canvas}×${res.canvas} RGBA)`);
    if (res.outHtml) console.log(`HTML     → ${outHtml}`);
    if (res.composer) console.log(`COMPOSER → ${composerDir} (${res.composer.layers.length} SVG layer(s))`);
  } catch (err) {
    console.error(`ERROR: ${err.message}`);
    process.exit(1);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main();
}
