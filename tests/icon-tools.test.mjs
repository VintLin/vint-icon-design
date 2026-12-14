import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { buildIcoBuffer, detectToolchain, exportIcons, planOutputs } from "../scripts/export-icons.mjs";
import { buildQaSheetHtml, generateQaSheet } from "../scripts/qa-sheet.mjs";
import { APPLE_SQUIRCLE_PATH_1024, buildAppleSquirclePath, compileIconHtml, renderIcon } from "../scripts/render-icon.mjs";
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

test("Apple Continuous Squircle path geometry matches 1024x1024 full-bleed and inset specs", () => {
  assert.ok(APPLE_SQUIRCLE_PATH_1024.includes("M 324 0 L 700 0"));
  assert.ok(APPLE_SQUIRCLE_PATH_1024.includes("946 78"));
  const insetPath = buildAppleSquirclePath(1024, 100);
  assert.ok(insetPath.startsWith("M "));
  assert.ok(insetPath.endsWith("Z"));
});

test("compileIconHtml compiles all 5 layers (mask, base+noise+bevel, glass plate, symbol, accents)", () => {
  const spec = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, "examples", "glass-capsule.icon.json"), "utf8"));
  const html = compileIconHtml(spec);
  assert.ok(html.includes('id="vint-mask-clip"'));
  assert.ok(html.includes("feTurbulence"));
  assert.ok(html.includes("backdrop-filter:blur(30px)"));
  assert.ok(html.includes('id="vint-rim-grad"'));
});

test("verifyIconSpec validates .icon.json and rejects invalid specs or leaked paths", () => {
  const validSpec = fs.readFileSync(path.join(REPO_ROOT, "examples", "matte-aperture.icon.json"), "utf8");
  assert.deepEqual(verifyIconSpec(validSpec).issues, []);

  const badMask = JSON.stringify({ kind: "app-icon", canvas: 1024, layers: { mask: { shape: "star" }, base: { fill: "#000" } } });
  assert.ok(verifyIconSpec(badMask).issues.some((i) => i.code === "SPEC_INVALID_MASK"));

  const syntheticLeak = "/Us" + "ers/alice/secret.png";
  const leaked = JSON.stringify({ kind: "app-icon", canvas: 1024, note: syntheticLeak, layers: { mask: { shape: "apple-squircle" }, base: { fill: "#000" } } });
  assert.ok(verifyIconSpec(leaked).issues.some((i) => i.code === "PERSONAL_PATH_LEAK"));
});

test("verifyIconSvg validates UI SVGs and blocks security/bounds violations", () => {
  const uiSvg = fs.readFileSync(path.join(REPO_ROOT, "examples", "ui-layers.svg"), "utf8");
  assert.deepEqual(verifyIconSvg(uiSvg, { type: "ui" }).issues, []);

  assert.equal(parseViewBox('<svg viewBox="0 0 24 24">').width, 24);
  assert.ok(checkXmlBalance("<svg><g></svg>").some((i) => i.code === "XML_TAG_MISMATCH"));

  const withScript = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><script>x()</script><circle cx="12" cy="12" r="8"/></svg>';
  assert.ok(verifyIconSvg(withScript).issues.some((i) => i.code === "FORBIDDEN_SCRIPT"));

  const clipped = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="12"/></svg>';
  assert.ok(verifyIconSvg(clipped, { type: "ui" }).issues.some((i) => i.code === "UI_CANVAS_CLIP"));
});

test("verifyIconPng checks 1024x1024 RGBA rendered masters", () => {
  for (const name of ["matte-aperture.png", "glass-capsule.png", "acrylic-tile.png"]) {
    const buf = fs.readFileSync(path.join(REPO_ROOT, "examples", name));
    const res = verifyIconPng(buf, { fileName: name });
    assert.deepEqual(res.issues, [], `Unexpected PNG issues for ${name}: ${JSON.stringify(res.issues)}`);
    assert.equal(res.dimensions, "1024x1024");
  }
});

test("buildIcoBuffer and planOutputs handle PNG and SVG inputs cleanly", () => {
  const pngWebPlan = planOutputs({ preset: "web", isSvgInput: false });
  assert.ok(!pngWebPlan.extras.some((e) => e.file === "favicon.svg"));
  assert.ok(pngWebPlan.icos.some((i) => i.file === "favicon.ico"));

  const svgWebPlan = planOutputs({ preset: "web", isSvgInput: true });
  assert.ok(svgWebPlan.extras.some((e) => e.file === "favicon.svg"));

  const fake16 = Buffer.concat([Buffer.from("89504e470d0a1a0a", "hex"), Buffer.alloc(16, 1)]);
  const fake256 = Buffer.concat([Buffer.from("89504e470d0a1a0a", "hex"), Buffer.alloc(32, 2)]);
  const ico = buildIcoBuffer([{ size: 256, buffer: fake256 }, { size: 16, buffer: fake16 }]);
  assert.equal(ico.readUInt16LE(2), 1);
  assert.equal(ico.readUInt16LE(4), 2);
  assert.equal(ico.readUInt8(6), 16);
  assert.equal(ico.readUInt8(22), 0); // 256 encoded as 0
});

test("renderIcon, generateQaSheet, and exportIcons run end-to-end on real layered icon", () => {
  const toolchain = detectToolchain();
  const hasChrome = toolchain.backends.some((b) => b.id === "chrome");
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "vint-icon-e2e-"));

  try {
    const specPath = path.join(REPO_ROOT, "examples", "acrylic-tile.icon.json");
    const renderedPng = path.join(tmpDir, "acrylic.png");

    if (hasChrome) {
      const renderRes = renderIcon({ specPath, outPng: renderedPng });
      assert.equal(renderRes.canvas, 1024);
      const info = readPngInfo(fs.readFileSync(renderedPng));
      assert.deepEqual(info, { width: 1024, height: 1024, colorType: 6 });

      // QA contact sheet
      const qaHtml = buildQaSheetHtml([renderedPng]);
      assert.ok(qaHtml.html.includes("#FF00FF"));
      const qaOut = path.join(tmpDir, "qa.png");
      generateQaSheet({ inputs: [renderedPng], outPath: qaOut });
      assert.ok(fs.existsSync(qaOut));
      assert.ok(fs.statSync(qaOut).size > 5000);
    }

    // Export from rendered PNG master (using pre-rendered example if no Chrome)
    const masterPng = hasChrome ? renderedPng : path.join(REPO_ROOT, "examples", "acrylic-tile.png");
    const dry = exportIcons({ inputPath: masterPng, outDir: path.join(tmpDir, "dry"), preset: "tauri", dryRun: true });
    assert.equal(dry.dryRun, true);
    assert.equal(dry.inputType, "png");

    if (toolchain.preferredPng) {
      const tauriOut = path.join(tmpDir, "tauri");
      const rep = exportIcons({ inputPath: masterPng, outDir: tauriOut, preset: "tauri" });
      assert.equal(rep.dryRun, false);
      const png256 = readPngInfo(fs.readFileSync(path.join(tauriOut, "128x128@2x.png")));
      assert.equal(png256.width, 256);
      assert.equal(png256.height, 256);
      const ico = fs.readFileSync(path.join(tauriOut, "icon.ico"));
      assert.equal(ico.readUInt16LE(4), 7);
      if (toolchain.iconutil) {
        const icns = fs.readFileSync(path.join(tauriOut, "icon.icns"));
        assert.equal(icns.subarray(0, 4).toString("ascii"), "icns");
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
