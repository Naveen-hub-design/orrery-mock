import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { APP_CONFIG } from "../src/config.js";
import { AssetLoader } from "../src/core/assets.js";
import { ORRERY_BODIES, drawSpriteCentered } from "../src/render/sprites.js";
import { Renderer } from "../src/render/renderer.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

function createMockCtx() {
  const calls = { drawImage: 0, arc: 0, fillText: 0, save: 0, restore: 0 };
  return {
    calls,
    imageSmoothingEnabled: false,
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1,
    globalAlpha: 1,
    font: "",
    textAlign: "",
    textBaseline: "",
    fillRect() {},
    beginPath() {},
    moveTo() {},
    lineTo() {},
    arc() { calls.arc += 1; },
    fill() {},
    stroke() {},
    save() { calls.save += 1; },
    restore() { calls.restore += 1; },
    translate() {},
    rotate() {},
    drawImage() { calls.drawImage += 1; },
    fillText() { calls.fillText += 1; }
  };
}

test("all manifest image assets exist on disk as valid SVG files", () => {
  const manifestPath = path.join(rootDir, "assets", "manifest.json");
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  assert.ok(manifest.images.length >= 7);

  for (const entry of manifest.images) {
    const absPath = path.resolve(rootDir, entry.src);
    assert.ok(fs.existsSync(absPath), `Missing asset: ${entry.src}`);
    const content = fs.readFileSync(absPath, "utf8");
    assert.match(content, /^<svg[\s>]/, `Asset is not valid SVG: ${entry.src}`);
    assert.match(content, /<\/svg>\s*$/, `SVG missing closing tag: ${entry.src}`);
  }
});

test("AssetLoader loads every image listed in manifest.json", async () => {
  const manifest = JSON.parse(
    fs.readFileSync(path.join(rootDir, "assets", "manifest.json"), "utf8")
  );
  const loader = new AssetLoader({
    fetchImpl: async () => ({ ok: true, json: async () => manifest }),
    imageLoader: async (src) => ({ src })
  });

  const summary = await loader.loadManifest(APP_CONFIG.assets.manifestUrl);
  assert.equal(summary.loadedCount, manifest.images.length);
  assert.equal(summary.totalCount, manifest.images.length);
  for (const entry of manifest.images) {
    assert.ok(loader.getImage(entry.id), `Asset not cached: ${entry.id}`);
  }
});

test("drawSpriteCentered handles null and rotated images safely", () => {
  const ctx = createMockCtx();
  assert.equal(drawSpriteCentered(ctx, null, 0, 0, 10, 10), false);
  assert.equal(drawSpriteCentered(ctx, {}, 50, 50, 20, 20, 0), true);
  assert.equal(drawSpriteCentered(ctx, {}, 50, 50, 20, 20, 0.5), true);
  assert.equal(ctx.calls.drawImage, 2);
  assert.equal(ctx.calls.save, ctx.calls.restore);
});

test("Renderer draws background, ring, sun, and all orbiting planets", () => {
  const loader = new AssetLoader();
  for (const id of [
    "starfield",
    "sextant_ring",
    "sun",
    ...ORRERY_BODIES.map((b) => b.spriteId)
  ]) {
    loader.images.set(id, { id });
  }

  const renderer = new Renderer(APP_CONFIG, loader);
  const ctx = createMockCtx();
  renderer.render(ctx, {
    phase: "playing",
    elapsedSec: 2,
    simTimeSec: 2,
    pointerX: 700,
    pointerY: 320,
    pointerDown: false,
    fps: 60
  });

  assert.equal(ctx.calls.drawImage, 3 + ORRERY_BODIES.length);
  assert.equal(ctx.calls.save, ctx.calls.restore);
  assert.ok(ctx.calls.arc >= ORRERY_BODIES.length);
});
