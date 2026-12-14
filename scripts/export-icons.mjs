#!/usr/bin/env node
/**
 * vint-icon-design multi-platform icon exporter (zero external npm dependencies).
 *
 * Accepts EITHER a rendered 1024x1024 master `.png` OR a vector `.svg` master,
 * and exports PNG sets, pure-JS multi-size Windows `.ico`, macOS `.icns` (via `iconutil`),
 * Web favicons, Tauri `src-tauri/icons/`, iOS, and Android bundles.
 *
 * Usage:
 *   node scripts/export-icons.mjs <master.png|master.svg> [--preset web|macos|tauri|ios|android|all]
 *     [--sizes 16,32,64,...] [--out <dir>] [--backend auto|rsvg|resvg|magick|inkscape|chrome|sips|qlmanage]
 *     [--color <hex>] [--keep-iconset] [--dry-run] [--json]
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

const MACOS_ICONSET_ENTRIES = [
  { file: "icon_16x16.png", size: 16 },
  { file: "icon_16x16@2x.png", size: 32 },
  { file: "icon_32x32.png", size: 32 },
  { file: "icon_32x32@2x.png", size: 64 },
  { file: "icon_128x128.png", size: 128 },
  { file: "icon_128x128@2x.png", size: 256 },
  { file: "icon_256x256.png", size: 256 },
  { file: "icon_256x256@2x.png", size: 512 },
  { file: "icon_512x512.png", size: 512 },
  { file: "icon_512x512@2x.png", size: 1024 },
];

const TAURI_PNG_ENTRIES = [
  { file: "32x32.png", size: 32 },
  { file: "64x64.png", size: 64 },
  { file: "128x128.png", size: 128 },
  { file: "128x128@2x.png", size: 256 },
  { file: "icon.png", size: 512 },
  { file: "StoreLogo.png", size: 50 },
  { file: "Square30x30Logo.png", size: 30 },
  { file: "Square44x44Logo.png", size: 44 },
  { file: "Square71x71Logo.png", size: 71 },
  { file: "Square89x89Logo.png", size: 89 },
  { file: "Square107x107Logo.png", size: 107 },
  { file: "Square142x142Logo.png", size: 142 },
  { file: "Square150x150Logo.png", size: 150 },
  { file: "Square284x284Logo.png", size: 284 },
  { file: "Square310x310Logo.png", size: 310 },
];

const WEB_PNG_ENTRIES = [
  { file: "favicon-16x16.png", size: 16 },
  { file: "favicon-32x32.png", size: 32 },
  { file: "apple-touch-icon.png", size: 180 },
  { file: "icon-192.png", size: 192 },
  { file: "icon-512.png", size: 512 },
];

const IOS_PNG_ENTRIES = [
  { file: "AppIcon-20x20@1x.png", size: 20 },
  { file: "AppIcon-20x20@2x.png", size: 40 },
  { file: "AppIcon-20x20@3x.png", size: 60 },
  { file: "AppIcon-29x29@1x.png", size: 29 },
  { file: "AppIcon-29x29@2x.png", size: 58 },
  { file: "AppIcon-29x29@3x.png", size: 87 },
  { file: "AppIcon-40x40@1x.png", size: 40 },
  { file: "AppIcon-40x40@2x.png", size: 80 },
  { file: "AppIcon-40x40@3x.png", size: 120 },
  { file: "AppIcon-60x60@2x.png", size: 120 },
  { file: "AppIcon-60x60@3x.png", size: 180 },
  { file: "AppIcon-76x76@1x.png", size: 76 },
  { file: "AppIcon-76x76@2x.png", size: 152 },
  { file: "AppIcon-83.5x83.5@2x.png", size: 167 },
  { file: "AppIcon-1024.png", size: 1024 },
];

const ANDROID_PNG_ENTRIES = [
  { file: "mipmap-mdpi/ic_launcher.png", size: 48 },
  { file: "mipmap-hdpi/ic_launcher.png", size: 72 },
  { file: "mipmap-xhdpi/ic_launcher.png", size: 96 },
  { file: "mipmap-xxhdpi/ic_launcher.png", size: 144 },
  { file: "mipmap-xxxhdpi/ic_launcher.png", size: 192 },
  { file: "playstore-512.png", size: 512 },
];

function whichCmd(cmd) {
  if (cmd.startsWith("/")) return fs.existsSync(cmd) ? cmd : null;
  try {
    return execFileSync("which", [cmd], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim() || null;
  } catch {
    return null;
  }
}

export function detectToolchain() {
  const rsvg = whichCmd("rsvg-convert");
  const resvg = whichCmd("resvg");
  const magick = whichCmd("magick") || whichCmd("convert");
  const inkscape = whichCmd("inkscape");
  let chrome = null;
  for (const c of CHROME_CANDIDATES) {
    const found = whichCmd(c);
    if (found) {
      chrome = found;
      break;
    }
  }
  const qlmanage = whichCmd("qlmanage");
  const sips = whichCmd("sips");
  const iconutil = whichCmd("iconutil");

  const svgBackends = [];
  if (rsvg) svgBackends.push({ id: "rsvg", bin: rsvg, alpha: true });
  if (resvg) svgBackends.push({ id: "resvg", bin: resvg, alpha: true });
  if (magick) svgBackends.push({ id: "magick", bin: magick, alpha: true });
  if (inkscape) svgBackends.push({ id: "inkscape", bin: inkscape, alpha: true });
  if (chrome) svgBackends.push({ id: "chrome", bin: chrome, alpha: true });
  if (qlmanage && sips) svgBackends.push({ id: "qlmanage", bin: qlmanage, sips, alpha: false });

  const pngBackends = [];
  if (sips) pngBackends.push({ id: "sips", bin: sips, alpha: true });
  if (magick) pngBackends.push({ id: "magick", bin: magick, alpha: true });
  if (chrome) pngBackends.push({ id: "chrome", bin: chrome, alpha: true });

  return {
    preferred: svgBackends[0] || null,
    preferredPng: pngBackends[0] || null,
    backends: svgBackends,
    pngBackends,
    iconutil,
  };
}

export function buildIcoBuffer(pngEntries) {
  if (!pngEntries.length) throw new Error("buildIcoBuffer requires at least one PNG entry");
  const sorted = [...pngEntries].sort((a, b) => a.size - b.size);
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(sorted.length, 4);

  const dirs = [];
  let offset = 6 + 16 * sorted.length;
  for (const entry of sorted) {
    const dir = Buffer.alloc(16);
    const dim = entry.size >= 256 ? 0 : entry.size;
    dir.writeUInt8(dim, 0);
    dir.writeUInt8(dim, 1);
    dir.writeUInt8(0, 2);
    dir.writeUInt8(0, 3);
    dir.writeUInt16LE(1, 4);
    dir.writeUInt16LE(32, 6);
    dir.writeUInt32LE(entry.buffer.length, 8);
    dir.writeUInt32LE(offset, 12);
    dirs.push(dir);
    offset += entry.buffer.length;
  }
  return Buffer.concat([header, ...dirs, ...sorted.map((e) => e.buffer)]);
}

export function prepareSvgForRaster(svgSrc, { color = null, targetSize = 1024 } = {}) {
  let out = svgSrc;
  if (color) out = out.replace(/currentColor/g, color);
  out = out.replace(/<svg\b([^>]*)>/i, (_full, attrs) => {
    const cleaned = attrs.replace(/\s+(?:width|height)\s*=\s*["'][^"']*["']/gi, "");
    return `<svg${cleaned} width="${targetSize}" height="${targetSize}">`;
  });
  return out;
}

export function planOutputs({ preset = "tauri", customSizes = null, baseName = "icon", isSvgInput = true }) {
  const pngs = [];
  const icos = [];
  const icns = [];
  const extras = [];

  if (customSizes && customSizes.length > 0) {
    for (const size of customSizes) pngs.push({ file: `${baseName}-${size}x${size}.png`, size });
  } else {
    const presets = preset === "all" ? ["web", "macos", "tauri", "ios", "android"] : [preset];
    const multi = preset === "all";
    const prefix = (p, rel) => (multi ? path.join(p, rel) : rel);

    for (const p of presets) {
      if (p === "web") {
        for (const e of WEB_PNG_ENTRIES) pngs.push({ file: prefix("web", e.file), size: e.size });
        icos.push({ file: prefix("web", "favicon.ico"), sizes: [16, 32, 48] });
        if (isSvgInput) extras.push({ kind: "copy-svg", file: prefix("web", "favicon.svg") });
        extras.push({ kind: "web-html", file: prefix("web", "head-tags.html") });
      } else if (p === "macos") {
        pngs.push({ file: prefix("macos", "icon.png"), size: 1024 });
        icns.push({ file: prefix("macos", "icon.icns"), iconsetDir: prefix("macos", "icon.iconset") });
      } else if (p === "tauri") {
        for (const e of TAURI_PNG_ENTRIES) pngs.push({ file: prefix("tauri", e.file), size: e.size });
        icos.push({ file: prefix("tauri", "icon.ico"), sizes: [16, 24, 32, 48, 64, 128, 256] });
        icns.push({ file: prefix("tauri", "icon.icns"), iconsetDir: prefix("tauri", "icon.iconset") });
      } else if (p === "ios") {
        for (const e of IOS_PNG_ENTRIES) pngs.push({ file: prefix("ios", e.file), size: e.size });
        extras.push({ kind: "ios-contents", file: prefix("ios", "Contents.json") });
      } else if (p === "android") {
        for (const e of ANDROID_PNG_ENTRIES) pngs.push({ file: prefix("android", e.file), size: e.size });
      } else {
        throw new Error(`Unknown preset "${p}". Expected: web | macos | tauri | ios | android | all`);
      }
    }
  }

  const sizeSet = new Set();
  for (const p of pngs) sizeSet.add(p.size);
  for (const ico of icos) for (const s of ico.sizes) sizeSet.add(s);
  if (icns.length > 0) for (const e of MACOS_ICONSET_ENTRIES) sizeSet.add(e.size);

  return { pngs, icos, icns, extras, uniqueSizes: [...sizeSet].sort((a, b) => a - b) };
}

function resizePngSizes(pngPath, sizes, backend) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "vint-icon-design-png-resize-"));
  const results = new Map();
  try {
    if (backend.id === "sips") {
      for (const size of sizes) {
        const outPng = path.join(tmpDir, `${size}.png`);
        execFileSync(backend.bin, ["-z", String(size), String(size), pngPath, "--out", outPng], { stdio: "ignore" });
        results.set(size, fs.readFileSync(outPng));
      }
    } else if (backend.id === "magick") {
      for (const size of sizes) {
        const outPng = path.join(tmpDir, `${size}.png`);
        execFileSync(backend.bin, [pngPath, "-resize", `${size}x${size}`, `PNG32:${outPng}`], { stdio: "ignore" });
        results.set(size, fs.readFileSync(outPng));
      }
    } else if (backend.id === "chrome") {
      const b64Png = fs.readFileSync(pngPath).toString("base64");
      const htmlPath = path.join(tmpDir, "resize.html");
      const html = `<!DOCTYPE html><html><body style="margin:0;background:transparent"><pre id="out"></pre><script>
const sizes = ${JSON.stringify(sizes)};
const img = new Image();
img.onload = () => {
  const out = {};
  for (const s of sizes) {
    const c = document.createElement('canvas'); c.width = s; c.height = s;
    const ctx = c.getContext('2d'); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, s, s);
    out[s] = c.toDataURL('image/png').split(',')[1];
  }
  document.getElementById('out').textContent = JSON.stringify(out);
};
img.src = 'data:image/png;base64,${b64Png}';
</script></body></html>`;
      fs.writeFileSync(htmlPath, html, "utf8");
      const dom = execFileSync(
        backend.bin,
        ["--headless=new", "--disable-gpu", "--no-first-run", "--virtual-time-budget=3000", "--dump-dom", `file://${htmlPath}`],
        { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], maxBuffer: 64 * 1024 * 1024 }
      );
      const m = dom.match(/<pre id="out">([\s\S]*?)<\/pre>/);
      const parsed = JSON.parse(m[1].replace(/&quot;/g, '"').replace(/&amp;/g, "&"));
      for (const size of sizes) results.set(size, Buffer.from(parsed[String(size)], "base64"));
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
  return results;
}

function rasterizeSvgSizes(svgSrc, sizes, backend, { color = null } = {}) {
  const maxSize = Math.max(...sizes, 1024);
  const preparedSvg = prepareSvgForRaster(svgSrc, { color, targetSize: maxSize });
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "vint-icon-design-export-"));
  const results = new Map();

  try {
    const tmpSvg = path.join(tmpDir, "master.svg");
    fs.writeFileSync(tmpSvg, preparedSvg, "utf8");

    if (backend.id === "rsvg") {
      for (const size of sizes) {
        const outPng = path.join(tmpDir, `${size}.png`);
        execFileSync(backend.bin, ["-w", String(size), "-h", String(size), tmpSvg, "-o", outPng], { stdio: "ignore" });
        results.set(size, fs.readFileSync(outPng));
      }
    } else if (backend.id === "resvg") {
      for (const size of sizes) {
        const outPng = path.join(tmpDir, `${size}.png`);
        execFileSync(backend.bin, ["-w", String(size), "-h", String(size), tmpSvg, outPng], { stdio: "ignore" });
        results.set(size, fs.readFileSync(outPng));
      }
    } else if (backend.id === "magick") {
      for (const size of sizes) {
        const outPng = path.join(tmpDir, `${size}.png`);
        execFileSync(backend.bin, ["-background", "none", tmpSvg, "-resize", `${size}x${size}`, `PNG32:${outPng}`], { stdio: "ignore" });
        results.set(size, fs.readFileSync(outPng));
      }
    } else if (backend.id === "inkscape") {
      for (const size of sizes) {
        const outPng = path.join(tmpDir, `${size}.png`);
        execFileSync(backend.bin, [tmpSvg, "--export-type=png", `--export-width=${size}`, `--export-height=${size}`, `--export-filename=${outPng}`], { stdio: "ignore" });
        results.set(size, fs.readFileSync(outPng));
      }
    } else if (backend.id === "chrome") {
      const b64Svg = Buffer.from(preparedSvg, "utf8").toString("base64");
      const htmlPath = path.join(tmpDir, "raster.html");
      const html = `<!DOCTYPE html><html><body style="margin:0;background:transparent"><pre id="out"></pre><script>
const sizes = ${JSON.stringify(sizes)};
const img = new Image();
img.onload = () => {
  const out = {};
  for (const s of sizes) {
    const c = document.createElement('canvas'); c.width = s; c.height = s;
    const ctx = c.getContext('2d'); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, s, s);
    out[s] = c.toDataURL('image/png').split(',')[1];
  }
  document.getElementById('out').textContent = JSON.stringify(out);
};
img.onerror = () => { document.getElementById('out').textContent = JSON.stringify({ error: 'SVG decode error' }); };
img.src = 'data:image/svg+xml;base64,${b64Svg}';
</script></body></html>`;
      fs.writeFileSync(htmlPath, html, "utf8");
      const dom = execFileSync(
        backend.bin,
        ["--headless=new", "--disable-gpu", "--no-first-run", "--virtual-time-budget=3000", "--dump-dom", `file://${htmlPath}`],
        { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], maxBuffer: 64 * 1024 * 1024 }
      );
      const m = dom.match(/<pre id="out">([\s\S]*?)<\/pre>/);
      const parsed = JSON.parse(m[1].replace(/&quot;/g, '"').replace(/&amp;/g, "&"));
      if (parsed.error) throw new Error(parsed.error);
      for (const size of sizes) results.set(size, Buffer.from(parsed[String(size)], "base64"));
    } else if (backend.id === "qlmanage") {
      execFileSync(backend.bin, ["-t", "-s", String(maxSize), "-o", tmpDir, tmpSvg], { stdio: "ignore" });
      const basePng = path.join(tmpDir, "master.svg.png");
      for (const size of sizes) {
        const outPng = path.join(tmpDir, `${size}.png`);
        execFileSync(backend.sips, ["-z", String(size), String(size), basePng, "--out", outPng], { stdio: "ignore" });
        results.set(size, fs.readFileSync(outPng));
      }
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
  return results;
}

function buildWebHeadSnippet(includeSvg) {
  const lines = ['<link rel="icon" href="/favicon.ico" sizes="any" />'];
  if (includeSvg) lines.push('<link rel="icon" href="/favicon.svg" type="image/svg+xml" />');
  lines.push(
    '<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png" />',
    '<link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png" />',
    '<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />',
    ""
  );
  return lines.join("\n");
}

function buildIosContentsJson() {
  return JSON.stringify({ images: [{ filename: "AppIcon-1024.png", idiom: "universal", platform: "ios", size: "1024x1024" }], info: { author: "vint-icon-design", version: 1 } }, null, 2) + "\n";
}

export function exportIcons({
  inputPath,
  outDir,
  preset = "tauri",
  customSizes = null,
  backendName = "auto",
  color = null,
  keepIconset = false,
  dryRun = false,
}) {
  const resolvedInput = path.resolve(inputPath);
  if (!fs.existsSync(resolvedInput)) throw new Error(`Input icon not found: ${inputPath}`);

  const ext = path.extname(resolvedInput).toLowerCase();
  const isSvg = ext === ".svg";
  const isPng = ext === ".png";
  if (!isSvg && !isPng) throw new Error(`Unsupported input format "${ext}". Expected .png or .svg`);

  const baseName = path.basename(resolvedInput, ext);
  const plan = planOutputs({ preset, customSizes, baseName, isSvgInput: isSvg });
  const toolchain = detectToolchain();

  const pool = isPng ? toolchain.pngBackends : toolchain.backends;
  let backend = isPng ? toolchain.preferredPng : toolchain.preferred;
  if (backendName !== "auto") {
    backend = pool.find((b) => b.id === backendName) || null;
    if (!backend) {
      throw new Error(`Requested backend "${backendName}" is not installed. Available: ${pool.map((b) => b.id).join(", ") || "none"}`);
    }
  }

  const warnings = [];
  if (dryRun) {
    if (!backend) warnings.push("No compatible local image processor found on PATH.");
    if (plan.icns.length > 0 && !toolchain.iconutil) warnings.push("iconutil is only available on macOS; .icns will be skipped and .iconset PNGs retained.");
    return {
      dryRun: true,
      input: path.basename(resolvedInput),
      inputType: isPng ? "png" : "svg",
      preset: customSizes ? "custom" : preset,
      backend: backend ? backend.id : null,
      iconutilAvailable: Boolean(toolchain.iconutil),
      plannedFiles: [...plan.pngs.map((p) => p.file), ...plan.icos.map((i) => i.file), ...plan.icns.map((i) => i.file), ...plan.extras.map((e) => e.file)],
      uniqueSizes: plan.uniqueSizes,
      warnings,
    };
  }

  if (!backend) {
    throw new Error(
      `No local ${isPng ? "PNG resizer" : "SVG rasterizer"} found. Install ImageMagick (magick), librsvg (rsvg-convert), or Chrome/Chromium.`
    );
  }
  if (!backend.alpha) {
    warnings.push(`Using fallback backend "${backend.id}" which may flatten alpha transparency to white.`);
  }

  const resolvedOut = path.resolve(outDir);
  fs.mkdirSync(resolvedOut, { recursive: true });

  const svgSrc = isSvg ? fs.readFileSync(resolvedInput, "utf8") : null;
  const rasterMap = isPng
    ? resizePngSizes(resolvedInput, plan.uniqueSizes, backend)
    : rasterizeSvgSizes(svgSrc, plan.uniqueSizes, backend, { color });

  const written = [];
  for (const item of plan.pngs) {
    const dest = path.join(resolvedOut, item.file);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, rasterMap.get(item.size));
    written.push(item.file);
  }
  for (const ico of plan.icos) {
    const dest = path.join(resolvedOut, ico.file);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, buildIcoBuffer(ico.sizes.map((size) => ({ size, buffer: rasterMap.get(size) }))));
    written.push(ico.file);
  }
  for (const item of plan.icns) {
    const iconsetAbs = path.join(resolvedOut, item.iconsetDir);
    fs.mkdirSync(iconsetAbs, { recursive: true });
    for (const slot of MACOS_ICONSET_ENTRIES) {
      fs.writeFileSync(path.join(iconsetAbs, slot.file), rasterMap.get(slot.size));
    }
    if (toolchain.iconutil) {
      const dest = path.join(resolvedOut, item.file);
      execFileSync(toolchain.iconutil, ["-c", "icns", iconsetAbs, "-o", dest], { stdio: "ignore" });
      written.push(item.file);
      if (!keepIconset) fs.rmSync(iconsetAbs, { recursive: true, force: true });
      else written.push(`${item.iconsetDir}/`);
    } else {
      warnings.push(`Skipped ${item.file} (iconutil unavailable on this OS); retained ${item.iconsetDir}/ PNGs.`);
      written.push(`${item.iconsetDir}/`);
    }
  }
  for (const extra of plan.extras) {
    const dest = path.join(resolvedOut, extra.file);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    if (extra.kind === "copy-svg" && svgSrc) fs.writeFileSync(dest, svgSrc, "utf8");
    else if (extra.kind === "web-html") fs.writeFileSync(dest, buildWebHeadSnippet(isSvg), "utf8");
    else if (extra.kind === "ios-contents") fs.writeFileSync(dest, buildIosContentsJson(), "utf8");
    written.push(extra.file);
  }

  if (preset === "all") {
    fs.writeFileSync(
      path.join(resolvedOut, "export-manifest.json"),
      JSON.stringify({ source: path.basename(resolvedInput), preset, backend: backend.id, files: written, warnings }, null, 2) + "\n",
      "utf8"
    );
    written.push("export-manifest.json");
  }

  return { dryRun: false, input: path.basename(resolvedInput), inputType: isPng ? "png" : "svg", preset: customSizes ? "custom" : preset, backend: backend.id, alphaPreserved: backend.alpha, written, warnings };
}

function main() {
  const args = process.argv.slice(2);
  let inputPath = null;
  let preset = "tauri";
  let outDir = "./dist/icons";
  let customSizes = null;
  let backendName = "auto";
  let color = null;
  let keepIconset = false;
  let dryRun = false;
  let jsonOut = false;

  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === "--preset" && args[i + 1]) preset = args[++i];
    else if (a === "--out" && args[i + 1]) outDir = args[++i];
    else if (a === "--sizes" && args[i + 1]) {
      customSizes = args[++i].split(",").map((s) => Number(s.trim())).filter((n) => Number.isInteger(n) && n > 0 && n <= 4096);
    } else if (a === "--backend" && args[i + 1]) backendName = args[++i];
    else if (a === "--color" && args[i + 1]) color = args[++i];
    else if (a === "--keep-iconset") keepIconset = true;
    else if (a === "--dry-run") dryRun = true;
    else if (a === "--json") jsonOut = true;
    else if (a === "-h" || a === "--help") {
      console.log("Usage: node scripts/export-icons.mjs <master.png|master.svg> [--preset web|macos|tauri|ios|android|all] [--sizes 16,32,...] [--out <dir>] [--backend auto|...] [--color <hex>] [--keep-iconset] [--dry-run] [--json]");
      process.exit(0);
    } else if (!a.startsWith("-")) inputPath = a;
  }

  if (!inputPath) {
    console.error("Missing <master.png|master.svg> argument.");
    process.exit(1);
  }
  try {
    const report = exportIcons({ inputPath, outDir, preset, customSizes, backendName, color, keepIconset, dryRun });
    if (jsonOut) console.log(JSON.stringify(report, null, 2));
    else if (report.dryRun) {
      console.log(`DRY-RUN  ${report.input} (preset: ${report.preset}, backend: ${report.backend || "none"})`);
      for (const f of report.plannedFiles) console.log(`  - ${f}`);
      for (const w of report.warnings) console.log(`WARN: ${w}`);
    } else {
      console.log(`EXPORTED ${report.input} → ${outDir} (preset: ${report.preset}, backend: ${report.backend})`);
      console.log(`Files written (${report.written.length}):`);
      for (const f of report.written) console.log(`  - ${f}`);
      for (const w of report.warnings) console.log(`WARN: ${w}`);
    }
  } catch (err) {
    console.error(`ERROR: ${err.message}`);
    process.exit(1);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main();
}
