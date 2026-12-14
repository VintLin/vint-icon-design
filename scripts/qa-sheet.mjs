#!/usr/bin/env node
/**
 * vint-icon-design Contact-Sheet QA generator (zero npm dependencies).
 *
 * Composites one or more rendered icon PNGs/SVGs onto Light (#FFFFFF), Dark (#050505),
 * and High-Contrast Magenta (#FF00FF) backdrops plus a 64/32/16px scale parity strip
 * to catch alpha fringes, squircle defects, dark-dock invisibility, and 16px muddiness.
 *
 * Usage:
 *   node scripts/qa-sheet.mjs <icon1.png> [icon2.png ...] --out <qa-sheet.png>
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

function toDataUri(filePath) {
  const abs = path.resolve(filePath);
  const ext = path.extname(abs).toLowerCase();
  const buf = fs.readFileSync(abs);
  const mime = ext === ".svg" ? "image/svg+xml" : "image/png";
  return `data:${mime};base64,${buf.toString("base64")}`;
}

export function buildQaSheetHtml(iconPaths) {
  const rows = iconPaths.map((p) => {
    const uri = toDataUri(p);
    const name = path.basename(p);
    return `
      <div class="row">
        <div class="label">${name}</div>
        <div class="cells">
          <div class="cell light"><img src="${uri}" width="128" height="128" /><span>LIGHT #FFF</span></div>
          <div class="cell dark"><img src="${uri}" width="128" height="128" /><span>DARK #050505</span></div>
          <div class="cell magenta"><img src="${uri}" width="128" height="128" /><span>ALPHA CHECK</span></div>
          <div class="cell scales">
            <div class="scale-row">
              <img src="${uri}" width="64" height="64" />
              <img src="${uri}" width="32" height="32" />
              <img src="${uri}" width="16" height="16" />
            </div>
            <span>64 · 32 · 16 PX</span>
          </div>
        </div>
      </div>`;
  });

  const height = 74 + iconPaths.length * 226;
  return {
    width: 960,
    height,
    html: `<!DOCTYPE html>
<html><head><meta charset="utf-8"><style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body {
    width: 960px; min-height: ${height}px;
    background: #F4F4F2; color: #09090B;
    font-family: -apple-system, BlinkMacSystemFont, "Inter", sans-serif;
    padding: 24px 28px;
  }
  h1 { font-size: 15px; font-weight: 600; margin-bottom: 16px; letter-spacing: -0.01em; }
  .row { margin-bottom: 20px; }
  .label { font-family: ui-monospace, Menlo, monospace; font-size: 12px; color: #5C5C66; margin-bottom: 8px; }
  .cells { display: grid; grid-template-columns: repeat(4, 1fr); gap: 14px; }
  .cell {
    height: 184px; border-radius: 12px;
    display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px;
    border: 1px solid rgba(9,9,11,0.1);
  }
  .cell span { font-family: ui-monospace, Menlo, monospace; font-size: 10.5px; letter-spacing: 0.04em; }
  .cell.light { background: #FFFFFF; color: #71717A; }
  .cell.dark { background: #050505; color: #A1A1AA; border-color: rgba(255,255,255,0.12); }
  .cell.magenta { background: #FF00FF; color: #09090B; }
  .cell.scales { background: #FFFFFF; color: #71717A; }
  .scale-row { display: flex; align-items: flex-end; gap: 16px; height: 128px; padding-bottom: 24px; }
</style></head>
<body>
  <h1>vint-icon-design QA Contact Sheet · Light / Dark / Alpha / 16px Legibility</h1>
  ${rows.join("\n")}
</body></html>`,
  };
}

export function generateQaSheet({ inputs, outPath }) {
  if (!inputs.length) throw new Error("At least one icon PNG or SVG path is required");
  for (const p of inputs) {
    if (!fs.existsSync(path.resolve(p))) throw new Error(`Icon file not found: ${p}`);
  }
  const chrome = findChrome();
  if (!chrome) {
    throw new Error("Headless Chrome/Chromium not found; required to render QA contact sheet.");
  }

  const { width, height, html } = buildQaSheetHtml(inputs);
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "vint-icon-design-qa-"));
  try {
    const tmpHtml = path.join(tmpDir, "qa.html");
    fs.writeFileSync(tmpHtml, html, "utf8");
    const dest = path.resolve(outPath);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    execFileSync(
      chrome,
      [
        "--headless=new",
        "--disable-gpu",
        "--no-first-run",
        "--force-device-scale-factor=2",
        `--window-size=${width},${height}`,
        `--screenshot=${dest}`,
        `file://${tmpHtml}`,
      ],
      { stdio: "ignore", timeout: 20000 }
    );
    return { outPath: dest, count: inputs.length, width, height };
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

function main() {
  const args = process.argv.slice(2);
  let outPath = "./qa-sheet.png";
  const inputs = [];

  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--out" && args[i + 1]) outPath = args[++i];
    else if (args[i] === "-h" || args[i] === "--help") {
      console.log("Usage: node scripts/qa-sheet.mjs <icon1.png> [icon2.png ...] --out <qa-sheet.png>");
      process.exit(0);
    } else if (!args[i].startsWith("-")) {
      inputs.push(args[i]);
    }
  }

  try {
    const res = generateQaSheet({ inputs, outPath });
    console.log(`QA SHEET → ${outPath} (${res.count} icon(s), ${res.width}×${res.height}@2x)`);
  } catch (err) {
    console.error(`ERROR: ${err.message}`);
    process.exit(1);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main();
}
