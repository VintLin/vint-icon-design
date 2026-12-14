#!/usr/bin/env node
/**
 * vint-icon multi-platform icon exporter (zero external npm dependencies).
 *
 * Renders a master SVG to PNG sets, pure-JS multi-size Windows .ico, macOS .icns
 * (via iconutil on macOS), Web favicons, Tauri desktop icon bundles, iOS, and Android sets.
 * Automatically selects the highest-quality local rasterizer or degrades gracefully.
 *
 * Usage:
 *   node scripts/export-icons.mjs <input.svg> [--preset web|macos|tauri|ios|android|all]
 *     [--sizes 16,32,64,...] [--out <dir>] [--backend auto|rsvg|resvg|magick|inkscape|chrome|qlmanage]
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
  if (cmd.startsWith("/")) {
    return fs.existsSync(cmd) ? cmd : null;
  }
  try {
    return execFileSync("which", [cmd], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim() || null;
  } catch {
    return null;
  }
}

/**
 * Probe available local rasterizers and packaging binaries.
 */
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

  const availableBackends = [];
  if (rsvg) availableBackends.push({ id: "rsvg", bin: rsvg, alpha: true });
  if (resvg) availableBackends.push({ id: "resvg", bin: resvg, alpha: true });
  if (magick) availableBackends.push({ id: "magick", bin: magick, alpha: true });
  if (inkscape) availableBackends.push({ id: "inkscape", bin: inkscape, alpha: true });
  if (chrome) availableBackends.push({ id: "chrome", bin: chrome, alpha: true });
  if (qlmanage && sips) availableBackends.push({ id: "qlmanage", bin: qlmanage, sips, alpha: false });

  return {
    preferred: availableBackends[0] || null,
    backends: availableBackends,
    iconutil,
  };
}

/**
 * Build a spec-compliant Windows .ico binary buffer from PNG entries.
 * Each PNG is stored natively (PNG-in-ICO, supported by Windows Vista+, macOS, Linux, and all browsers).
 * @param {Array<{ size: number, buffer: Buffer }>} pngEntries
 */
export function buildIcoBuffer(pngEntries) {
  if (!pngEntries.length) {
    throw new Error("buildIcoBuffer requires at least one PNG entry");
  }
  const sorted = [...pngEntries].sort((a, b) => a.size - b.size);
  const headerSize = 6;
  const dirEntrySize = 16;
  const header = Buffer.alloc(headerSize);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type: 1 = ICO
  header.writeUInt16LE(sorted.length, 4);

  const dirBuffers = [];
  let offset = headerSize + dirEntrySize * sorted.length;

  for (const entry of sorted) {
    const dir = Buffer.alloc(dirEntrySize);
    const dim = entry.size >= 256 ? 0 : entry.size;
    dir.writeUInt8(dim, 0); // width (0 means 256)
    dir.writeUInt8(dim, 1); // height
    dir.writeUInt8(0, 2); // color count
    dir.writeUInt8(0, 3); // reserved
    dir.writeUInt16LE(1, 4); // color planes
    dir.writeUInt16LE(32, 6); // bits per pixel
    dir.writeUInt32LE(entry.buffer.length, 8);
    dir.writeUInt32LE(offset, 12);
    dirBuffers.push(dir);
    offset += entry.buffer.length;
  }

  return Buffer.concat([header, ...dirBuffers, ...sorted.map((e) => e.buffer)]);
}

/**
 * Prepare SVG source for high-resolution rasterization (optional currentColor override & explicit dimensions).
 */
export function prepareSvgForRaster(svgSrc, { color = null, targetSize = 1024 } = {}) {
  let out = svgSrc;
  if (color) {
    out = out.replace(/currentColor/g, color);
  }
  // Ensure explicit width/height at targetSize so headless canvas renders at crisp full vector resolution
  out = out.replace(/<svg\b([^>]*)>/i, (_full, attrs) => {
    let cleaned = attrs.replace(/\s+(?:width|height)\s*=\s*["'][^"']*["']/gi, "");
    return `<svg${cleaned} width="${targetSize}" height="${targetSize}">`;
  });
  return out;
}

/**
 * Compute planned files and required unique pixel sizes for a preset or custom sizes list.
 */
export function planOutputs({ preset = "tauri", customSizes = null, baseName = "icon" }) {
  const pngs = [];
  const icos = [];
  const icns = [];
  const extras = [];

  if (customSizes && customSizes.length > 0) {
    for (const size of customSizes) {
      pngs.push({ file: `${baseName}-${size}x${size}.png`, size });
    }
  } else {
    const presets = preset === "all" ? ["web", "macos", "tauri", "ios", "android"] : [preset];
    const multi = preset === "all";
    const prefix = (p, rel) => (multi ? path.join(p, rel) : rel);

    for (const p of presets) {
      if (p === "web") {
        for (const e of WEB_PNG_ENTRIES) pngs.push({ file: prefix("web", e.file), size: e.size });
        icos.push({ file: prefix("web", "favicon.ico"), sizes: [16, 32, 48] });
        extras.push({ kind: "copy-svg", file: prefix("web", "favicon.svg") });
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

  return {
    pngs,
    icos,
    icns,
    extras,
    uniqueSizes: [...sizeSet].sort((a, b) => a - b),
  };
}

/**
 * Rasterize SVG to a Map<size, Buffer> using the chosen backend.
 */
function rasterizeSizes(svgSrc, sizes, backend, { color = null } = {}) {
  const maxSize = Math.max(...sizes, 1024);
  const preparedSvg = prepareSvgForRaster(svgSrc, { color, targetSize: maxSize });
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "vint-icon-export-"));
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
        execFileSync(
          backend.bin,
          ["-background", "none", tmpSvg, "-resize", `${size}x${size}`, `PNG32:${outPng}`],
          { stdio: "ignore" }
        );
        results.set(size, fs.readFileSync(outPng));
      }
    } else if (backend.id === "inkscape") {
      for (const size of sizes) {
        const outPng = path.join(tmpDir, `${size}.png`);
        execFileSync(
          backend.bin,
          [tmpSvg, "--export-type=png", `--export-width=${size}`, `--export-height=${size}`, `--export-filename=${outPng}`],
          { stdio: "ignore" }
        );
        results.set(size, fs.readFileSync(outPng));
      }
    } else if (backend.id === "chrome") {
      const b64Svg = Buffer.from(preparedSvg, "utf8").toString("base64");
      const htmlPath = path.join(tmpDir, "raster.html");
      const html = `<!DOCTYPE html><html><body style="margin:0;padding:0;background:transparent">
<pre id="out"></pre>
<script>
const sizes = ${JSON.stringify(sizes)};
const img = new Image();
img.onload = () => {
  const out = {};
  for (const s of sizes) {
    const c = document.createElement('canvas');
    c.width = s; c.height = s;
    const ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, s, s);
    out[s] = c.toDataURL('image/png').split(',')[1];
  }
  document.getElementById('out').textContent = JSON.stringify(out);
};
img.onerror = () => {
  document.getElementById('out').textContent = JSON.stringify({ error: 'Failed to decode SVG in browser' });
};
img.src = 'data:image/svg+xml;base64,${b64Svg}';
</script></body></html>`;
      fs.writeFileSync(htmlPath, html, "utf8");
      const dom = execFileSync(
        backend.bin,
        ["--headless=new", "--disable-gpu", "--no-first-run", "--virtual-time-budget=3000", "--dump-dom", `file://${htmlPath}`],
        { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], maxBuffer: 64 * 1024 * 1024 }
      );
      const m = dom.match(/<pre id="out">([\s\S]*?)<\/pre>/);
      if (!m || !m[1].trim()) {
        throw new Error("Headless Chrome rasterizer returned empty output");
      }
      const decoded = m[1].replace(/&quot;/g, '"').replace(/&amp;/g, "&");
      const parsed = JSON.parse(decoded);
      if (parsed.error) {
        throw new Error(parsed.error);
      }
      for (const size of sizes) {
        results.set(size, Buffer.from(parsed[String(size)], "base64"));
      }
    } else if (backend.id === "qlmanage") {
      execFileSync(backend.bin, ["-t", "-s", String(maxSize), "-o", tmpDir, tmpSvg], { stdio: "ignore" });
      const basePng = path.join(tmpDir, "master.svg.png");
      if (!fs.existsSync(basePng)) {
        throw new Error("qlmanage failed to render master PNG");
      }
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

function buildWebHeadSnippet() {
  return [
    '<link rel="icon" href="/favicon.ico" sizes="any" />',
    '<link rel="icon" href="/favicon.svg" type="image/svg+xml" />',
    '<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png" />',
    '<link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png" />',
    '<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />',
    "",
  ].join("\n");
}

function buildIosContentsJson() {
  return JSON.stringify(
    {
      images: [
        { filename: "AppIcon-1024.png", idiom: "universal", platform: "ios", size: "1024x1024" },
      ],
      info: { author: "vint-icon", version: 1 },
    },
    null,
    2
  ) + "\n";
}

/**
 * Main programmatic export entry point.
 */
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
  if (!fs.existsSync(resolvedInput)) {
    throw new Error(`Input SVG not found: ${inputPath}`);
  }
  const svgSrc = fs.readFileSync(resolvedInput, "utf8");
  const baseName = path.basename(resolvedInput, ".svg");
  const plan = planOutputs({ preset, customSizes, baseName });
  const toolchain = detectToolchain();

  let backend = toolchain.preferred;
  if (backendName !== "auto") {
    backend = toolchain.backends.find((b) => b.id === backendName) || null;
    if (!backend) {
      throw new Error(
        `Requested backend "${backendName}" is not installed. Available: ${
          toolchain.backends.map((b) => b.id).join(", ") || "none"
        }`
      );
    }
  }

  const warnings = [];
  if (dryRun) {
    if (!backend) {
      warnings.push(
        "No SVG rasterizer found on PATH. Install librsvg (rsvg-convert), resvg, ImageMagick (magick), Inkscape, or Chrome/Chromium to run real exports."
      );
    }
    if (plan.icns.length > 0 && !toolchain.iconutil) {
      warnings.push("iconutil is only available on macOS; .icns generation will be skipped and .iconset PNGs retained.");
    }
    return {
      dryRun: true,
      input: path.basename(resolvedInput),
      preset: customSizes ? "custom" : preset,
      backend: backend ? backend.id : null,
      iconutilAvailable: Boolean(toolchain.iconutil),
      plannedFiles: [
        ...plan.pngs.map((p) => p.file),
        ...plan.icos.map((i) => i.file),
        ...plan.icns.map((i) => i.file),
        ...plan.extras.map((e) => e.file),
      ],
      uniqueSizes: plan.uniqueSizes,
      warnings,
    };
  }

  if (!backend) {
    throw new Error(
      "No local SVG-to-PNG rasterizer found. Install one of:\n" +
        "  - macOS:  brew install librsvg   (or install Google Chrome)\n" +
        "  - Linux:  sudo apt install librsvg2-bin   (or resvg / imagemagick / chromium)\n" +
        "  - Or run with --dry-run to inspect the export plan without rasterizing."
    );
  }

  if (!backend.alpha) {
    warnings.push(
      `Using fallback rasterizer "${backend.id}" which may flatten transparent backgrounds to white. Install rsvg-convert, resvg, or Chrome for full alpha transparency.`
    );
  }

  const resolvedOut = path.resolve(outDir);
  fs.mkdirSync(resolvedOut, { recursive: true });

  const rasterMap = rasterizeSizes(svgSrc, plan.uniqueSizes, backend, { color });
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
    const icoBuf = buildIcoBuffer(ico.sizes.map((size) => ({ size, buffer: rasterMap.get(size) })));
    fs.writeFileSync(dest, icoBuf);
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
      if (!keepIconset) {
        fs.rmSync(iconsetAbs, { recursive: true, force: true });
      } else {
        written.push(`${item.iconsetDir}/`);
      }
    } else {
      warnings.push(`Skipped ${item.file} (iconutil not available on this OS); retained ${item.iconsetDir}/ PNGs.`);
      written.push(`${item.iconsetDir}/`);
    }
  }

  for (const extra of plan.extras) {
    const dest = path.join(resolvedOut, extra.file);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    if (extra.kind === "copy-svg") {
      fs.writeFileSync(dest, svgSrc, "utf8");
    } else if (extra.kind === "web-html") {
      fs.writeFileSync(dest, buildWebHeadSnippet(), "utf8");
    } else if (extra.kind === "ios-contents") {
      fs.writeFileSync(dest, buildIosContentsJson(), "utf8");
    }
    written.push(extra.file);
  }

  if (preset === "all") {
    const manifestFile = "export-manifest.json";
    fs.writeFileSync(
      path.join(resolvedOut, manifestFile),
      JSON.stringify(
        {
          source: path.basename(resolvedInput),
          preset,
          backend: backend.id,
          files: written,
          warnings,
        },
        null,
        2
      ) + "\n",
      "utf8"
    );
    written.push(manifestFile);
  }

  return {
    dryRun: false,
    input: path.basename(resolvedInput),
    preset: customSizes ? "custom" : preset,
    backend: backend.id,
    alphaPreserved: backend.alpha,
    written,
    warnings,
  };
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
      customSizes = args[++i]
        .split(",")
        .map((s) => Number(s.trim()))
        .filter((n) => Number.isInteger(n) && n > 0 && n <= 4096);
      if (customSizes.length === 0) {
        console.error("Invalid --sizes list. Example: --sizes 16,32,64,128,256,512,1024");
        process.exit(1);
      }
    } else if (a === "--backend" && args[i + 1]) backendName = args[++i];
    else if (a === "--color" && args[i + 1]) color = args[++i];
    else if (a === "--keep-iconset") keepIconset = true;
    else if (a === "--dry-run") dryRun = true;
    else if (a === "--json") jsonOut = true;
    else if (a === "-h" || a === "--help") {
      console.log(
        "Usage: node scripts/export-icons.mjs <input.svg> [--preset web|macos|tauri|ios|android|all] [--sizes 16,32,...] [--out <dir>] [--backend auto|rsvg|resvg|magick|inkscape|chrome|qlmanage] [--color <hex>] [--keep-iconset] [--dry-run] [--json]"
      );
      process.exit(0);
    } else if (!a.startsWith("-")) {
      inputPath = a;
    }
  }

  if (!inputPath) {
    console.error("Missing required <input.svg> argument. Run with --help for usage.");
    process.exit(1);
  }

  try {
    const report = exportIcons({
      inputPath,
      outDir,
      preset,
      customSizes,
      backendName,
      color,
      keepIconset,
      dryRun,
    });

    if (jsonOut) {
      console.log(JSON.stringify(report, null, 2));
    } else if (report.dryRun) {
      console.log(`DRY-RUN  ${report.input} (preset: ${report.preset}, backend: ${report.backend || "none"})`);
      console.log(`Planned outputs (${report.plannedFiles.length}):`);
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
