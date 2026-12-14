#!/usr/bin/env node
/**
 * vint-icon layered icon compiler & renderer (zero npm dependencies).
 *
 * Compiles a declarative `.icon.json` layer-stack specification into an HTML/CSS+SVG
 * composition with exact Apple Continuous Squircle masking, fine noise grain, rim bevels,
 * drop/ambient shadows, and real CSS backdrop-filter glassmorphism, then renders a
 * pixel-accurate transparent RGBA PNG via headless Chrome/Chromium.
 *
 * Usage:
 *   node scripts/render-icon.mjs <spec.icon.json> --out <output.png> [--html <preview.html>] [--size 1024]
 */

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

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
 * straight edge tangent at 324px, superellipse n ≈ 4.4).
 */
export const APPLE_SQUIRCLE_PATH_1024 =
  "M 324 0 L 700 0 C 834 0 893 25 946 78 C 999 131 1024 190 1024 324 " +
  "L 1024 700 C 1024 834 999 893 946 946 C 893 999 834 1024 700 1024 " +
  "L 324 1024 C 190 1024 131 999 78 946 C 25 893 0 834 0 700 " +
  "L 0 324 C 0 190 25 131 78 78 C 131 25 190 0 324 0 Z";

/**
 * Scale the canonical 1024x1024 Apple Continuous Squircle into an inset box [inset, 1024-inset].
 */
export function buildAppleSquirclePath(canvas = 1024, inset = 0) {
  const size = canvas - inset * 2;
  const s = size / 1024;
  const tx = (v) => (inset + v * s).toFixed(2);
  const ty = (v) => (inset + v * s).toFixed(2);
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

function cssBackground(fill) {
  if (!fill) return "transparent";
  if (typeof fill === "string") return fill;
  if (fill.type === "linear-gradient") {
    const angle = fill.angle ?? 180;
    const stops = (fill.stops || []).map((s) => `${s.color} ${s.offset}`).join(", ");
    return `linear-gradient(${angle}deg, ${stops})`;
  }
  if (fill.type === "radial-gradient") {
    const cx = fill.cx ?? "50%";
    const cy = fill.cy ?? "50%";
    const stops = (fill.stops || []).map((s) => `${s.color} ${s.offset}`).join(", ");
    return `radial-gradient(circle at ${cx} ${cy}, ${stops})`;
  }
  return "transparent";
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Compile a declarative `.icon.json` layer-stack spec into a self-contained HTML document.
 */
export function compileIconHtml(spec) {
  const canvas = Number(spec.canvas || 1024);
  const layers = spec.layers || {};
  const mask = layers.mask || { shape: "apple-squircle", inset: 0 };
  const base = layers.base || {};
  const plate = layers.plate || { enabled: false };
  const symbol = layers.symbol || { enabled: false };
  const accents = Array.isArray(layers.accents) ? layers.accents : [];

  const inset = Number(mask.inset || 0);
  const maskPath = buildAppleSquirclePath(canvas, inset);

  let clipCss = "none";
  if (mask.shape === "apple-squircle") {
    clipCss = "url(#vint-mask-clip)";
  } else if (mask.shape === "rounded-rect") {
    const rx = mask.rx ?? Math.round((canvas - inset * 2) * 0.224);
    clipCss = `inset(${inset}px round ${rx}px)`;
  } else if (mask.shape === "circle") {
    clipCss = `circle(${(canvas - inset * 2) / 2}px at 50% 50%)`;
  }

  // Layer 1: Base surface + optional sheen + optional noise + optional rim bevel
  const baseBg = cssBackground(base.fill);
  const sheen = base.sheen && base.sheen.enabled ? base.sheen : null;
  const sheenBg = sheen
    ? `radial-gradient(circle at ${sheen.cx || "72%"} ${sheen.cy || "18%"}, ${sheen.color || "#FFFFFF"} 0%, transparent ${sheen.r || "62%"})`
    : null;

  const noise = base.noise && base.noise.enabled ? base.noise : null;
  const rim = base.rimBevel && base.rimBevel.enabled ? base.rimBevel : null;
  const rimStrokePath = buildAppleSquirclePath(canvas, inset + (rim ? (rim.width || 6) / 2 : 3));

  // Optional background SVG layer (sits under frosted glass plates so backdrop-filter refracts it)
  const baseOverlaySvg = base.overlaySvg || "";

  // Layer 2: Midground Plate (card / capsule / frosted glass)
  let plateHtml = "";
  if (plate && plate.enabled) {
    const px = plate.x ?? 202;
    const py = plate.y ?? 202;
    const pw = plate.width ?? 620;
    const ph = plate.height ?? 620;
    const prx = plate.shape === "circle" ? Math.max(pw, ph) / 2 : plate.shape === "capsule" ? Math.min(pw, ph) / 2 : plate.rx ?? 116;
    const pBg = cssBackground(plate.fill);
    const glass = plate.glass && plate.glass.enabled ? plate.glass : null;
    const pBackdrop = glass ? `blur(${glass.blur ?? 24}px) saturate(${glass.saturate ?? 140}%)` : "none";
    const pBorder = glass
      ? `${glass.borderWidth ?? 2.5}px solid ${glass.borderColor || "rgba(255,255,255,0.55)"}`
      : plate.border || "none";
    const shadowParts = [];
    if (plate.shadow) {
      const s = plate.shadow;
      shadowParts.push(`${s.dx ?? 0}px ${s.dy ?? 24}px ${s.blur ?? 48}px ${s.spread ?? 0}px ${s.color || "rgba(0,0,0,0.3)"}`);
    }
    if (plate.innerShadow) shadowParts.push(plate.innerShadow);
    const pShadow = shadowParts.length ? shadowParts.join(", ") : "none";

    plateHtml = `
      <div class="layer-plate" style="
        left:${px}px; top:${py}px; width:${pw}px; height:${ph}px;
        border-radius:${prx}px;
        background:${pBg};
        border:${pBorder};
        box-shadow:${pShadow};
        backdrop-filter:${pBackdrop};
        -webkit-backdrop-filter:${pBackdrop};
      ">${plate.svg ? `<svg viewBox="0 0 ${pw} ${ph}" width="${pw}" height="${ph}" style="display:block">${plate.svg}</svg>` : ""}</div>`;
  }

  // Layer 3: Foreground Symbol (SVG boolean paths or geometric monogram text)
  let symbolHtml = "";
  if (symbol && symbol.enabled !== false) {
    const symFilterParts = [];
    if (symbol.shadow) {
      const s = symbol.shadow;
      symFilterParts.push(`drop-shadow(${s.dx ?? 0}px ${s.dy ?? 16}px ${s.blur ?? 18}px ${s.color || "rgba(0,0,0,0.34)"})`);
    }
    const symFilter = symFilterParts.length ? symFilterParts.join(" ") : "none";

    if (symbol.mode === "text" && symbol.text) {
      const t = symbol.text;
      const fontSize = t.fontSize ?? 460;
      const fontWeight = t.fontWeight ?? 800;
      const letterSpacing = t.letterSpacing ?? "-0.04em";
      const color = t.color ?? "#FFFFFF";
      const fontFamily = t.fontFamily || '"SF Pro Display", -apple-system, BlinkMacSystemFont, "Inter", sans-serif';
      const tx = t.offsetX ?? 0;
      const ty = t.offsetY ?? 0;
      const textShadow = symbol.shadow
        ? `${symbol.shadow.dx ?? 0}px ${symbol.shadow.dy ?? 16}px ${symbol.shadow.blur ?? 20}px ${symbol.shadow.color || "rgba(0,0,0,0.34)"}`
        : "none";
      symbolHtml = `
        <div class="layer-symbol-text" style="
          font-family:${fontFamily};
          font-size:${fontSize}px;
          font-weight:${fontWeight};
          letter-spacing:${letterSpacing};
          color:${color};
          transform:translate(${tx}px, ${ty}px);
          text-shadow:${textShadow};
        ">${escapeHtml(t.content || "")}</div>`;
    } else if (symbol.svg) {
      symbolHtml = `
        <svg class="layer-symbol-svg" viewBox="0 0 ${canvas} ${canvas}" width="${canvas}" height="${canvas}" style="filter:${symFilter};">
          ${symbol.defs ? `<defs>${symbol.defs}</defs>` : ""}
          ${symbol.svg}
        </svg>`;
    }
  }

  // Layer 4: Accents (glint dots, sparkles, specular overlays)
  const accentHtml = accents
    .filter((a) => a && a.enabled !== false)
    .map((a, idx) => {
      if (a.type === "glint") {
        const x = a.x ?? 318;
        const y = a.y ?? 318;
        const r = a.r ?? 30;
        const glowR = a.glowRadius ?? 52;
        const dotColor = a.color || "#2563EB";
        const glintColor = a.glintColor || "#FFFFFF";
        const glowOpacity = a.glowOpacity ?? 0.95;
        return `
          <svg class="layer-accent" viewBox="0 0 ${canvas} ${canvas}" width="${canvas}" height="${canvas}">
            <defs>
              <radialGradient id="vint-glint-${idx}" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stop-color="${glintColor}" stop-opacity="${glowOpacity}" />
                <stop offset="42%" stop-color="${glintColor}" stop-opacity="${(glowOpacity * 0.52).toFixed(2)}" />
                <stop offset="100%" stop-color="${glintColor}" stop-opacity="0" />
              </radialGradient>
            </defs>
            <circle cx="${x}" cy="${y}" r="${r}" fill="${dotColor}" />
            <circle cx="${x + Math.round(r * 0.35)}" cy="${y + Math.round(r * 0.35)}" r="${glowR}" fill="url(#vint-glint-${idx})" />
            <circle cx="${x + Math.round(r * 0.22)}" cy="${y + Math.round(r * 0.22)}" r="${Math.round(r * 0.52)}" fill="${glintColor}" />
          </svg>`;
      }
      if (a.type === "svg" && a.svg) {
        const filter = a.shadow
          ? `drop-shadow(${a.shadow.dx ?? 0}px ${a.shadow.dy ?? 8}px ${a.shadow.blur ?? 14}px ${a.shadow.color || "rgba(0,0,0,0.28)"})`
          : "none";
        return `
          <svg class="layer-accent" viewBox="0 0 ${canvas} ${canvas}" width="${canvas}" height="${canvas}" style="filter:${filter};">
            ${a.defs ? `<defs>${a.defs}</defs>` : ""}
            ${a.svg}
          </svg>`;
      }
      return "";
    })
    .join("\n");

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(spec.name || "vint-icon")}</title>
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  html, body {
    width: ${canvas}px;
    height: ${canvas}px;
    background: transparent;
    overflow: hidden;
  }
  .stage {
    position: relative;
    width: ${canvas}px;
    height: ${canvas}px;
    background: transparent;
  }
  .masked-root {
    position: relative;
    width: ${canvas}px;
    height: ${canvas}px;
    clip-path: ${clipCss};
    -webkit-clip-path: ${clipCss};
    background: ${baseBg};
  }
  .layer-sheen, .layer-noise, .layer-overlay-svg, .layer-rim, .layer-symbol-svg, .layer-accent {
    position: absolute;
    inset: 0;
    width: ${canvas}px;
    height: ${canvas}px;
    pointer-events: none;
  }
  .layer-plate {
    position: absolute;
    overflow: hidden;
  }
  .layer-symbol-text {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    line-height: 1;
    user-select: none;
  }
</style>
</head>
<body>
<div class="stage">
  <svg width="0" height="0" style="position:absolute">
    <defs>
      <clipPath id="vint-mask-clip" clipPathUnits="userSpaceOnUse">
        <path d="${maskPath}" />
      </clipPath>
      ${
        noise
          ? `<filter id="vint-noise-filter" x="0%" y="0%" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency="${noise.frequency ?? 0.85}" numOctaves="${noise.octaves ?? 3}" stitchTiles="stitch" />
        <feColorMatrix type="saturate" values="0" />
      </filter>`
          : ""
      }
    </defs>
  </svg>

  <div class="masked-root" style="${rim && rim.innerShadow ? `box-shadow:${rim.innerShadow};` : ""}">
    ${sheenBg ? `<div class="layer-sheen" style="background:${sheenBg}; opacity:${sheen.opacity ?? 0.14};"></div>` : ""}
    ${baseOverlaySvg ? `<svg class="layer-overlay-svg" viewBox="0 0 ${canvas} ${canvas}" width="${canvas}" height="${canvas}">${baseOverlaySvg}</svg>` : ""}
    ${
      noise
        ? `<svg class="layer-noise" viewBox="0 0 ${canvas} ${canvas}" width="${canvas}" height="${canvas}" style="opacity:${noise.opacity ?? 0.08}; mix-blend-mode:${noise.blendMode || "overlay"};">
        <rect width="${canvas}" height="${canvas}" filter="url(#vint-noise-filter)" />
      </svg>`
        : ""
    }
    ${plateHtml}
    ${symbolHtml}
    ${accentHtml}
    ${
      rim
        ? `<svg class="layer-rim" viewBox="0 0 ${canvas} ${canvas}" width="${canvas}" height="${canvas}">
        <defs>
          <linearGradient id="vint-rim-grad" x1="50%" y1="0%" x2="50%" y2="100%">
            <stop offset="0%" stop-color="${rim.topColor || "rgba(255,255,255,0.32)"}" />
            <stop offset="45%" stop-color="${rim.midColor || rim.bottomColor || "rgba(255,255,255,0.06)"}" />
            <stop offset="100%" stop-color="${rim.bottomColor || "rgba(255,255,255,0.03)"}" />
          </linearGradient>
        </defs>
        <path d="${rimStrokePath}" fill="none" stroke="url(#vint-rim-grad)" stroke-width="${rim.width ?? 6}" />
      </svg>`
        : ""
    }
  </div>
</div>
</body>
</html>
`;
}

/**
 * Render a `.icon.json` spec into a transparent RGBA PNG (and optional HTML file).
 */
export function renderIcon({ specPath, outPng, outHtml = null, size = null }) {
  const resolvedSpec = path.resolve(specPath);
  if (!fs.existsSync(resolvedSpec)) {
    throw new Error(`Icon spec not found: ${specPath}`);
  }
  const spec = JSON.parse(fs.readFileSync(resolvedSpec, "utf8"));
  const canvas = Number(size || spec.canvas || 1024);
  const html = compileIconHtml({ ...spec, canvas });

  if (outHtml) {
    const htmlDest = path.resolve(outHtml);
    fs.mkdirSync(path.dirname(htmlDest), { recursive: true });
    fs.writeFileSync(htmlDest, html, "utf8");
  }

  if (!outPng) {
    return { htmlOnly: true, outHtml };
  }

  const chrome = findChrome();
  if (!chrome) {
    throw new Error(
      "Headless Chrome/Chromium not found. Install Google Chrome or Chromium, or set CHROME_PATH to render layered .icon.json specs to PNG."
    );
  }

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "vint-icon-render-"));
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
    return { outPng: pngDest, outHtml: outHtml ? path.resolve(outHtml) : null, canvas };
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

function main() {
  const args = process.argv.slice(2);
  let specPath = null;
  let outPng = null;
  let outHtml = null;
  let size = null;

  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === "--out" && args[i + 1]) outPng = args[++i];
    else if (a === "--html" && args[i + 1]) outHtml = args[++i];
    else if (a === "--size" && args[i + 1]) size = Number(args[++i]);
    else if (a === "-h" || a === "--help") {
      console.log("Usage: node scripts/render-icon.mjs <spec.icon.json> --out <icon.png> [--html <preview.html>] [--size 1024]");
      process.exit(0);
    } else if (!a.startsWith("-")) {
      specPath = a;
    }
  }

  if (!specPath) {
    console.error("Missing <spec.icon.json> argument. Run with --help for usage.");
    process.exit(1);
  }
  if (!outPng && !outHtml) {
    outPng = specPath.replace(/\.icon\.json$/i, ".png");
  }

  try {
    const res = renderIcon({ specPath, outPng, outHtml, size });
    if (res.outPng) console.log(`RENDERED ${path.basename(specPath)} → ${outPng} (${res.canvas}×${res.canvas} RGBA)`);
    if (res.outHtml) console.log(`HTML     → ${outHtml}`);
  } catch (err) {
    console.error(`ERROR: ${err.message}`);
    process.exit(1);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main();
}
