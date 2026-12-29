import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { APP_CONFIG } from "../src/config.js";
import { formatError, ErrorReporter } from "../src/core/errors.js";
import { AssetLoader } from "../src/core/assets.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

test("APP_CONFIG defines valid canvas and loop settings", () => {
  assert.ok(APP_CONFIG.canvas.logicalWidth > 0);
  assert.ok(APP_CONFIG.canvas.logicalHeight > 0);
  assert.ok(APP_CONFIG.canvas.maxDevicePixelRatio >= 1);
  assert.ok(APP_CONFIG.loop.fixedDeltaSec > 0 && APP_CONFIG.loop.fixedDeltaSec <= 0.1);
  assert.ok(APP_CONFIG.loop.maxFrameDeltaSec >= APP_CONFIG.loop.fixedDeltaSec);
});

test("assets/manifest.json exists and is valid JSON", () => {
  const manifestPath = path.join(rootDir, "assets", "manifest.json");
  const raw = fs.readFileSync(manifestPath, "utf8");
  const parsed = JSON.parse(raw);
  assert.equal(typeof parsed.version, "number");
  assert.ok(Array.isArray(parsed.images));
  assert.ok(Array.isArray(parsed.data));
});

test("AssetLoader loads empty manifest without errors", async () => {
  const loader = new AssetLoader({
    fetchImpl: async () => ({
      ok: true,
      json: async () => ({ version: 1, images: [], data: [], audio: [] })
    })
  });

  let progressCalled = false;
  const result = await loader.loadManifest("./assets/manifest.json", () => {
    progressCalled = true;
  });

  assert.equal(result.version, 1);
  assert.equal(result.loadedCount, 0);
  assert.equal(result.totalCount, 0);
  assert.equal(progressCalled, true);
});

test("AssetLoader rejects cleanly on HTTP failure", async () => {
  const loader = new AssetLoader({
    fetchImpl: async () => ({
      ok: false,
      status: 404,
      json: async () => ({})
    })
  });

  await assert.rejects(() => loader.loadManifest("./missing.json"), /HTTP 404/);
});

test("formatError and ErrorReporter handle Error and string inputs", () => {
  assert.equal(formatError(new Error("boom")), "boom");
  assert.equal(formatError("plain failure"), "plain failure");

  const overlayEl = { hidden: true };
  const messageEl = { textContent: "" };
  const reporter = new ErrorReporter({ overlayEl, messageEl });
  const prevConsoleError = console.error;
  console.error = () => {};
  try {
    const entry = reporter.report("test", new Error("init failed"), { fatal: true });
    assert.equal(entry.context, "test");
    assert.equal(overlayEl.hidden, false);
    assert.match(messageEl.textContent, /init failed/);
  } finally {
    console.error = prevConsoleError;
  }
});
