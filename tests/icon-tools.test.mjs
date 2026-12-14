import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { buildIcoBuffer, detectToolchain, exportIcons, planOutputs } from "../scripts/export-icons.mjs";
import { compileParametricSpec, deriveOklchPalette, oklchToColor } from "../scripts/material-compiler.mjs";
import { buildQaSheetHtml, generateQaSheet } from "../scripts/qa-sheet.mjs";
import {
  APPLE_SQUIRCLE_PATH_1024,
  buildAppleSquirclePath,
  compileIconHtml,
  exportIconComposerBundle,
  renderIcon,
} from "../scripts/render-icon.mjs";
import { checkXmlBalance, parseViewBox, verifyIconPng, verifyIconSpec, verifyIconSvg } from "../scripts/verify-icon.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");

function readPngInfo(buf) {
  assert.equal(buf.subarray(0, 8).toString("hex"), "89504e470d0a1a0a", "Invalid PNG signature");
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
    colorType: buf.readUInt8(25),
  };
}

test("Apple Continuous Squircle path matches exact 1024x1024 full-bleed and inset landmarks", () => {
  assert.ok(APPLE_SQUIRCLE_PATH_1024.includes("M 324 0 L 700 0"));
  assert.ok(APPLE_SQUIRCLE_PATH_1024.includes("946 78"));
  const insetPath = buildAppleSquirclePath(1024, 100);
  assert.ok(insetPath.startsWith("M "));
  assert.ok(insetPath.endsWith("Z"));
});

test("compileIconHtml faithfully compiles Figma fills[], strokes[], INNER_SHADOW, LAYER_BLUR, and NOISE", () => {
  const obsidian = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, "examples", "obsidian-mark.icon.json"), "utf8"));
  const obsidianHtml = compileIconHtml(obsidian);
  assert.ok(obsidianHtml.includes('id="vint-root-mask"'));
  assert.ok(obsidianHtml.includes("feTurbulence"));
  assert.ok(obsidianHtml.includes('feFuncA type="table" tableValues="1 0"')); // True contour INNER_SHADOW

  const acrylic = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, "examples", "soft-acrylic.icon.json"), "utf8"));
  const acrylicHtml = compileIconHtml(acrylic);
  assert.ok(/blur\(\d+\.\d+px\)/.test(acrylicHtml)); // LAYER_BLUR compiled to CSS blur()

  // Verify Figma 2025 effects: duo/multi NOISE, glass NOISE, PROGRESSIVE_BLUR, TEXTURE, dashed stroke
  const advHtml = compileIconHtml({
    schemaVersion: "2.0",
    kind: "app-icon",
    name: "adv",
    canvas: 1024,
    mask: { shape: "apple-squircle" },
    children: [
      {
        id: "tex",
        type: "rect",
        x: 0,
        y: 0,
        width: 1024,
        height: 1024,
        fills: [{ type: "SOLID", color: "#111111" }],
        strokes: [{ color: "#FFFFFF", width: 2, dashPattern: [8, 4], linecap: "round" }],
        effects: [
          { type: "NOISE", mode: "duo", color1: "#FFFFFF", color2: "#111111", opacity: 0.08 },
          { type: "NOISE", mode: "multi", opacity: 0.05 },
          { type: "TEXTURE", frequency: 0.04, scale: 3 },
        ],
      },
      {
        id: "prog",
        type: "rect",
        x: 200,
        y: 200,
        width: 600,
        height: 600,
        cornerRadius: 80,
        fills: [{ type: "SOLID", color: "rgba(255,255,255,0.2)" }],
        effects: [
          { type: "PROGRESSIVE_BLUR", endRadius: 36, angle: 180 },
          { type: "NOISE", mode: "mono", opacity: 0.06 },
        ],
      },
    ],
  });
  assert.ok(advHtml.includes("feDisplacementMap"));
  assert.ok(advHtml.includes('stroke-dasharray="8 4"'));
  assert.ok(advHtml.includes("mask-image:linear-gradient(180deg"));
  assert.ok(advHtml.includes("gnz-")); // Frosted glass grain inside glass node

  // Verify arbitrary vector path + BACKGROUND_BLUR + GRADIENT_ANGULAR + gradient stroke
  const pathGlassHtml = compileIconHtml({
    schemaVersion: "2.0",
    kind: "app-icon",
    name: "path-glass",
    canvas: 1024,
    mask: { shape: "apple-squircle" },
    children: [
      {
        id: "glass-path",
        type: "path",
        d: "M 300 300 L 724 300 L 512 724 Z",
        fills: [{ type: "GRADIENT_ANGULAR", fromAngle: 45, stops: [{ offset: 0, color: "#fff" }, { offset: 1, color: "#000" }] }],
        strokes: [{ width: 2, gradient: { type: "GRADIENT_LINEAR", angle: 135, stops: [{ offset: 0, color: "#fff" }, { offset: 1, color: "rgba(255,255,255,0.2)" }] } }],
        effects: [{ type: "BACKGROUND_BLUR", radius: 24 }],
      },
    ],
  });
  assert.ok(pathGlassHtml.includes("conic-gradient("));
  assert.ok(pathGlassHtml.includes("backdrop-filter:blur(12.00px)"));
  assert.ok(pathGlassHtml.includes("gcl-")); // Vector path clipPath on glass node
});

test("verifyIconSpec validates Figma v2 specs and flags invalid types, heavy noise, or leaked paths", () => {
  for (const file of ["obsidian-mark.icon.json", "soft-acrylic.icon.json", "layered-glass.icon.json"]) {
    const raw = fs.readFileSync(path.join(REPO_ROOT, "examples", file), "utf8");
    assert.deepEqual(verifyIconSpec(raw, { fileName: file }).issues, []);
  }

  const badMask = JSON.stringify({ kind: "app-icon", canvas: 1024, mask: { shape: "star" }, children: [{ type: "rect" }] });
  assert.ok(verifyIconSpec(badMask).issues.some((i) => i.code === "SPEC_INVALID_MASK"));

  const heavyNoise = JSON.stringify({
    kind: "app-icon",
    canvas: 1024,
    mask: { shape: "apple-squircle" },
    children: [{ id: "bg", type: "squircle", fills: [{ type: "SOLID", color: "#111" }], effects: [{ type: "NOISE", opacity: 0.25 }] }],
  });
  assert.ok(verifyIconSpec(heavyNoise).issues.some((i) => i.code === "SPEC_HEAVY_NOISE"));

  const syntheticLeak = "/Us" + "ers/alice/secret.png";
  const leaked = JSON.stringify({ kind: "app-icon", canvas: 1024, note: syntheticLeak, mask: { shape: "apple-squircle" }, children: [{ type: "rect" }] });
  assert.ok(verifyIconSpec(leaked).issues.some((i) => i.code === "PERSONAL_PATH_LEAK"));
});

test("verifyIconSvg validates UI SVGs and blocks security or bounds violations", () => {
  const uiSvg = fs.readFileSync(path.join(REPO_ROOT, "examples", "ui-layers.svg"), "utf8");
  assert.deepEqual(verifyIconSvg(uiSvg, { type: "ui" }).issues, []);
  assert.equal(parseViewBox('<svg viewBox="0 0 24 24">').width, 24);
  assert.ok(checkXmlBalance("<svg><g></svg>").some((i) => i.code === "XML_TAG_MISMATCH"));

  const withScript = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><script>x()</script><circle cx="12" cy="12" r="8"/></svg>';
  assert.ok(verifyIconSvg(withScript).issues.some((i) => i.code === "FORBIDDEN_SCRIPT"));
});

test("verifyIconPng checks all rendered 1024x1024 RGBA masters", () => {
  for (const name of ["obsidian-mark.png", "soft-acrylic.png", "layered-glass.png"]) {
    const buf = fs.readFileSync(path.join(REPO_ROOT, "examples", name));
    const res = verifyIconPng(buf, { fileName: name });
    assert.deepEqual(res.issues, []);
    assert.equal(res.dimensions, "1024x1024");
  }
});

test("buildIcoBuffer and planOutputs handle PNG and SVG inputs cleanly", () => {
  assert.ok(!planOutputs({ preset: "web", isSvgInput: false }).extras.some((e) => e.file === "favicon.svg"));
  assert.ok(planOutputs({ preset: "web", isSvgInput: true }).extras.some((e) => e.file === "favicon.svg"));

  const fake16 = Buffer.concat([Buffer.from("89504e470d0a1a0a", "hex"), Buffer.alloc(16, 1)]);
  const fake256 = Buffer.concat([Buffer.from("89504e470d0a1a0a", "hex"), Buffer.alloc(32, 2)]);
  const ico = buildIcoBuffer([{ size: 256, buffer: fake256 }, { size: 16, buffer: fake16 }]);
  assert.equal(ico.readUInt16LE(2), 1);
  assert.equal(ico.readUInt16LE(4), 2);
  assert.equal(ico.readUInt8(22), 0);
});

test("renderIcon, Apple Icon Composer .icon export, qaSheet, and exportIcons run end-to-end", () => {
  const toolchain = detectToolchain();
  const hasChrome = toolchain.backends.some((b) => b.id === "chrome");
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "vint-icon-design-v2-e2e-"));

  try {
    const specPath = path.join(REPO_ROOT, "examples", "obsidian-mark.icon.json");
    const spec = JSON.parse(fs.readFileSync(specPath, "utf8"));

    // Apple Icon Composer .icon bundle export
    const composerDir = path.join(tmpDir, "Obsidian.icon");
    const compRes = exportIconComposerBundle(spec, composerDir);
    assert.ok(fs.existsSync(path.join(composerDir, "icon.json")));
    assert.equal(compRes.layers.length, 1);
    assert.ok(fs.existsSync(path.join(composerDir, "Assets", compRes.layers[0])));

    const renderedPng = path.join(tmpDir, "obsidian.png");
    if (hasChrome) {
      const renderRes = renderIcon({ specPath, outPng: renderedPng });
      assert.equal(renderRes.canvas, 1024);
      assert.deepEqual(readPngInfo(fs.readFileSync(renderedPng)), { width: 1024, height: 1024, colorType: 6 });

      const qaHtml = buildQaSheetHtml([renderedPng]);
      assert.ok(qaHtml.html.includes("#FF00FF"));
      const qaOut = path.join(tmpDir, "qa.png");
      generateQaSheet({ inputs: [renderedPng], outPath: qaOut });
      assert.ok(fs.statSync(qaOut).size > 5000);
    }

    const masterPng = hasChrome ? renderedPng : path.join(REPO_ROOT, "examples", "obsidian-mark.png");
    if (toolchain.preferredPng) {
      const tauriOut = path.join(tmpDir, "tauri");
      exportIcons({ inputPath: masterPng, outDir: tauriOut, preset: "tauri" });
      assert.equal(readPngInfo(fs.readFileSync(path.join(tauriOut, "128x128@2x.png"))).width, 256);
      assert.equal(fs.readFileSync(path.join(tauriOut, "icon.ico")).readUInt16LE(4), 7);
      if (toolchain.iconutil) {
        assert.equal(fs.readFileSync(path.join(tauriOut, "icon.icns")).subarray(0, 4).toString("ascii"), "icns");
      }
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("CLI verify-icon.mjs passes examples/ under --strict", () => {
  const script = path.join(REPO_ROOT, "scripts", "verify-icon.mjs");
  const out = execFileSync(process.execPath, [script, "--strict", path.join(REPO_ROOT, "examples")], { encoding: "utf8" });
  assert.match(out, /0 error\(s\), 0 warning\(s\)/);
});

test("OKLCH parametric material compiler & anti-slop hard gates work end-to-end", () => {
  const hex = oklchToColor(0.65, 0.16, 250);
  assert.match(hex, /^#[0-9A-F]{6}$/);
  const pal = deriveOklchPalette({ hue: 250, chroma: 0.16, surface: "light-mist" });
  assert.equal(pal.baseStops.length, 2);

  const tmplRaw = fs.readFileSync(path.join(REPO_ROOT, "templates", "app-icon.template.json"), "utf8");
  assert.deepEqual(verifyIconSpec(tmplRaw, { parametricOnly: true }).issues, []);

  const compiled = compileParametricSpec(JSON.parse(tmplRaw));
  assert.equal(compiled.children[0].material, undefined);
  assert.ok(compiled.children[0].fills.length > 0);
  const html = compileIconHtml(JSON.parse(tmplRaw));
  assert.ok(html.includes("backdrop-filter:blur("));

  // Hard gate: dark bottom INNER_SHADOW blocked
  const darkBottom = JSON.stringify({
    kind: "app-icon",
    canvas: 1024,
    mask: { shape: "apple-squircle" },
    children: [{ id: "bad", type: "rect", effects: [{ type: "INNER_SHADOW", x: 0, y: -16, blur: 32, color: "rgba(120, 40, 15, 0.35)" }] }],
  });
  assert.ok(verifyIconSpec(darkBottom).issues.some((i) => i.code === "SPEC_DARK_BOTTOM_INNER_SHADOW"));

  // Hard gate: muddy dark LAYER_BLUR blob blocked
  const muddyBlur = JSON.stringify({
    kind: "app-icon",
    canvas: 1024,
    mask: { shape: "apple-squircle" },
    children: [{ id: "mud", type: "rect", opacity: 0.38, fills: [{ type: "SOLID", color: "#09110E" }], effects: [{ type: "LAYER_BLUR", radius: 34 }] }],
  });
  assert.ok(verifyIconSpec(muddyBlur).issues.some((i) => i.code === "SPEC_MUDDY_DARK_BLUR"));

  // Hard gate: raw effects on parametric material node blocked
  const mixedRaw = JSON.stringify({
    kind: "app-icon",
    canvas: 1024,
    mask: { shape: "apple-squircle" },
    palette: { hue: 220, chroma: 0.16, surface: "light-mist" },
    children: [{ id: "x", type: "rect", material: { type: "solid", tone: "accent" }, effects: [{ type: "DROP_SHADOW", x: 0, y: 20, blur: 40, color: "#000" }] }],
  });
  assert.ok(verifyIconSpec(mixedRaw, { parametricOnly: true }).issues.some((i) => i.code === "SPEC_RAW_EFFECTS_ON_MATERIAL"));
});
