import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import {
  buildIcoBuffer,
  detectToolchain,
  exportIcons,
  planOutputs,
  prepareSvgForRaster,
} from "../scripts/export-icons.mjs";
import { checkXmlBalance, parseViewBox, verifyIconSvg } from "../scripts/verify-icon.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");

function readPngDimensions(buf) {
  // PNG signature (8 bytes) + IHDR length (4) + "IHDR" (4) + width (4 BE) + height (4 BE)
  assert.equal(buf.subarray(0, 8).toString("hex"), "89504e470d0a1a0a", "Invalid PNG signature");
  assert.equal(buf.subarray(12, 16).toString("ascii"), "IHDR", "Missing IHDR chunk");
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
  };
}

test("parseViewBox parses valid and rejects malformed viewBoxes", () => {
  assert.deepEqual(parseViewBox('<svg viewBox="0 0 24 24">'), {
    valid: true,
    minX: 0,
    minY: 0,
    width: 24,
    height: 24,
    raw: "0 0 24 24",
  });
  assert.equal(parseViewBox('<svg viewBox="0 0 -10 24">').valid, false);
  assert.equal(parseViewBox("<svg width='24'>"), null);
});

test("checkXmlBalance detects unclosed tags, mismatches, and unescaped ampersands", () => {
  assert.equal(checkXmlBalance('<svg viewBox="0 0 24 24"><path d="M0 0" /></svg>').length, 0);
  const mismatch = checkXmlBalance("<svg><g><path d='M0 0'/></svg>");
  assert.ok(mismatch.some((i) => i.code === "XML_TAG_MISMATCH"));
  const amp = checkXmlBalance("<svg><title>A & B</title></svg>");
  assert.ok(amp.some((i) => i.code === "XML_UNESCAPED_AMP"));
});

test("verifyIconSvg passes all repository example SVGs with zero issues", () => {
  const examplesDir = path.join(REPO_ROOT, "examples");
  const files = fs.readdirSync(examplesDir).filter((f) => f.endsWith(".svg")).sort();
  assert.ok(files.length >= 4, "Expected at least 4 example SVGs");

  for (const file of files) {
    const src = fs.readFileSync(path.join(examplesDir, file), "utf8");
    const res = verifyIconSvg(src, { type: "auto", fileName: file });
    assert.deepEqual(res.issues, [], `Expected 0 issues for examples/${file}, got: ${JSON.stringify(res.issues)}`);
  }
});

test("verifyIconSvg blocks forbidden tags, external refs, and personal path leaks", () => {
  const withScript = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><script>alert(1)</script><circle cx="12" cy="12" r="8"/></svg>';
  assert.ok(verifyIconSvg(withScript).issues.some((i) => i.code === "FORBIDDEN_SCRIPT"));

  const withImage = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024"><image href="x.png" width="1024" height="1024"/></svg>';
  assert.ok(verifyIconSvg(withImage).issues.some((i) => i.code === "FORBIDDEN_IMAGE"));

  const withImport = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><style>@import url("https://example.com/a.css");</style><circle cx="12" cy="12" r="8"/></svg>';
  const importRes = verifyIconSvg(withImport);
  assert.ok(importRes.issues.some((i) => i.code === "FORBIDDEN_IMPORT"));
  assert.ok(importRes.issues.some((i) => i.code === "EXTERNAL_URL_REF"));

  const syntheticLeakPath = "/Us" + "ers/demo-user/icons/secret.svg";
  const withLeak = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><!-- ${syntheticLeakPath} --><circle cx="12" cy="12" r="8"/></svg>`;
  assert.ok(verifyIconSvg(withLeak).issues.some((i) => i.code === "PERSONAL_PATH_LEAK"));
});

test("verifyIconSvg enforces UI stroke discipline, square ratio, and bounds", () => {
  const nonSquareUi = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 24"><rect x="4" y="4" width="24" height="16"/></svg>';
  assert.ok(verifyIconSvg(nonSquareUi, { type: "ui" }).issues.some((i) => i.code === "UI_NON_SQUARE"));

  const badStroke = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#111111" stroke-width="1.75"><circle cx="12" cy="12" r="8"/></svg>';
  const badRes = verifyIconSvg(badStroke, { type: "ui" });
  assert.ok(badRes.issues.some((i) => i.code === "UI_MISSING_ROUND_CAP"));
  assert.ok(badRes.issues.some((i) => i.code === "UI_HARDCODED_STROKE_COLOR"));

  const clipped = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="12"/></svg>';
  assert.ok(verifyIconSvg(clipped, { type: "ui" }).issues.some((i) => i.code === "UI_CANVAS_CLIP"));
});

test("verifyIconSvg checks App icon rules (text & generic defs IDs)", () => {
  const appWithIssues = [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">',
    '  <defs><linearGradient id="bg"><stop offset="0%" stop-color="#000"/></linearGradient></defs>',
    '  <rect width="1024" height="1024" rx="224" fill="url(#bg)"/>',
    '  <text x="512" y="512">A</text>',
    "</svg>",
  ].join("\n");
  const res = verifyIconSvg(appWithIssues, { type: "app" });
  assert.ok(res.issues.some((i) => i.code === "APP_RAW_TEXT"));
  assert.ok(res.issues.some((i) => i.code === "APP_GENERIC_DEF_ID"));
});

test("planOutputs computes complete platform bundles", () => {
  const webPlan = planOutputs({ preset: "web" });
  assert.ok(webPlan.pngs.some((p) => p.file === "apple-touch-icon.png" && p.size === 180));
  assert.ok(webPlan.icos.some((i) => i.file === "favicon.ico"));
  assert.ok(webPlan.extras.some((e) => e.file === "favicon.svg"));

  const tauriPlan = planOutputs({ preset: "tauri" });
  assert.ok(tauriPlan.pngs.some((p) => p.file === "128x128@2x.png" && p.size === 256));
  assert.ok(tauriPlan.pngs.some((p) => p.file === "Square310x310Logo.png" && p.size === 310));
  assert.ok(tauriPlan.icos.some((i) => i.file === "icon.ico"));
  assert.ok(tauriPlan.icns.some((i) => i.file === "icon.icns"));

  const customPlan = planOutputs({ customSizes: [16, 48], baseName: "mark" });
  assert.deepEqual(
    customPlan.pngs.map((p) => p.file),
    ["mark-16x16.png", "mark-48x48.png"]
  );
});

test("buildIcoBuffer writes valid multi-size PNG-in-ICO structure", () => {
  const fakePng16 = Buffer.concat([Buffer.from("89504e470d0a1a0a", "hex"), Buffer.alloc(24, 1)]);
  const fakePng256 = Buffer.concat([Buffer.from("89504e470d0a1a0a", "hex"), Buffer.alloc(40, 2)]);
  const ico = buildIcoBuffer([
    { size: 256, buffer: fakePng256 },
    { size: 16, buffer: fakePng16 },
  ]);

  // Header: reserved=0, type=1, count=2
  assert.equal(ico.readUInt16LE(0), 0);
  assert.equal(ico.readUInt16LE(2), 1);
  assert.equal(ico.readUInt16LE(4), 2);
  // First entry sorted by size: 16x16
  assert.equal(ico.readUInt8(6), 16);
  assert.equal(ico.readUInt8(7), 16);
  assert.equal(ico.readUInt32LE(6 + 8), fakePng16.length);
  // Second entry: 256 encoded as 0
  assert.equal(ico.readUInt8(22), 0);
  assert.equal(ico.readUInt8(23), 0);
  assert.equal(ico.readUInt32LE(22 + 8), fakePng256.length);
});

test("prepareSvgForRaster replaces currentColor and sets explicit dimensions", () => {
  const src = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" stroke="currentColor"><circle cx="12" cy="12" r="8"/></svg>';
  const prep = prepareSvgForRaster(src, { color: "#2563EB", targetSize: 512 });
  assert.ok(prep.includes('stroke="#2563EB"'));
  assert.ok(prep.includes('width="512" height="512"'));
});

test("exportIcons supports dry-run, rejects unknown backend, and runs real export when rasterizer exists", () => {
  const masterSvg = path.join(REPO_ROOT, "examples", "app-mark-obsidian.svg");

  const dry = exportIcons({ inputPath: masterSvg, outDir: "/tmp/unused", preset: "web", dryRun: true });
  assert.equal(dry.dryRun, true);
  assert.ok(dry.plannedFiles.includes("favicon.ico"));
  assert.ok(dry.plannedFiles.includes("icon-512.png"));

  assert.throws(
    () => exportIcons({ inputPath: masterSvg, outDir: "/tmp/unused", preset: "web", backendName: "nonexistent-tool" }),
    /Requested backend "nonexistent-tool" is not installed/
  );

  const toolchain = detectToolchain();
  if (!toolchain.preferred) {
    // Gracefully verify error guidance when running on a host with zero rasterizers
    assert.throws(
      () => exportIcons({ inputPath: masterSvg, outDir: "/tmp/unused", preset: "web" }),
      /No local SVG-to-PNG rasterizer found/
    );
    return;
  }

  const tmpOut = fs.mkdtempSync(path.join(os.tmpdir(), "vint-icon-test-"));
  try {
    // Test Web preset real export
    const webOut = path.join(tmpOut, "web");
    const webReport = exportIcons({ inputPath: masterSvg, outDir: webOut, preset: "web" });
    assert.equal(webReport.dryRun, false);
    assert.ok(fs.existsSync(path.join(webOut, "favicon.ico")));
    assert.ok(fs.existsSync(path.join(webOut, "favicon.svg")));
    assert.ok(fs.existsSync(path.join(webOut, "head-tags.html")));

    const png32 = readPngDimensions(fs.readFileSync(path.join(webOut, "favicon-32x32.png")));
    assert.deepEqual(png32, { width: 32, height: 32 });
    const png180 = readPngDimensions(fs.readFileSync(path.join(webOut, "apple-touch-icon.png")));
    assert.deepEqual(png180, { width: 180, height: 180 });

    // Test Tauri preset real export (including .ico and macOS .icns when iconutil is present)
    const tauriOut = path.join(tmpOut, "tauri");
    const tauriReport = exportIcons({ inputPath: masterSvg, outDir: tauriOut, preset: "tauri" });
    const png256 = readPngDimensions(fs.readFileSync(path.join(tauriOut, "128x128@2x.png")));
    assert.deepEqual(png256, { width: 256, height: 256 });
    const icoBuf = fs.readFileSync(path.join(tauriOut, "icon.ico"));
    assert.equal(icoBuf.readUInt16LE(2), 1);
    assert.equal(icoBuf.readUInt16LE(4), 7); // 16,24,32,48,64,128,256

    if (toolchain.iconutil) {
      const icnsBuf = fs.readFileSync(path.join(tauriOut, "icon.icns"));
      assert.equal(icnsBuf.subarray(0, 4).toString("ascii"), "icns", "Invalid macOS .icns header");
      assert.ok(tauriReport.written.includes("icon.icns"));
    }
  } finally {
    fs.rmSync(tmpOut, { recursive: true, force: true });
  }
});

test("CLI verify-icon.mjs passes examples/ under --strict", () => {
  const script = path.join(REPO_ROOT, "scripts", "verify-icon.mjs");
  const out = execFileSync(process.execPath, [script, "--strict", path.join(REPO_ROOT, "examples")], {
    encoding: "utf8",
  });
  assert.match(out, /0 error\(s\), 0 warning\(s\)/);
});
