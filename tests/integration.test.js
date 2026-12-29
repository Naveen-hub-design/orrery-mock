import test from "node:test";
import assert from "node:assert/strict";

import { APP_CONFIG } from "../src/config.js";
import { AudioSystem } from "../src/core/audio.js";
import { Game } from "../src/core/game.js";
import { Renderer } from "../src/render/renderer.js";
import { AssetLoader } from "../src/core/assets.js";
import { ORRERY_BODIES } from "../src/render/sprites.js";

function createMockAudioContextClass() {
  let closed = false;
  let plays = 0;
  return {
    getStats: () => ({ closed, plays }),
    AudioContext: class {
      constructor() {
        this.state = "suspended";
        this.currentTime = 0;
        this.destination = {};
      }
      resume() {
        this.state = "running";
        return Promise.resolve();
      }
      close() {
        closed = true;
        return Promise.resolve();
      }
      createOscillator() {
        return {
          type: "sine",
          frequency: {
            setValueAtTime() {},
            exponentialRampToValueAtTime() {}
          },
          connect() {},
          start() { plays += 1; },
          stop() {}
        };
      }
      createGain() {
        return {
          gain: {
            setValueAtTime() {},
            linearRampToValueAtTime() {},
            exponentialRampToValueAtTime() {}
          },
          connect() {}
        };
      }
    }
  };
}

function createFullMockCtx() {
  let saveDepth = 0;
  let maxDepth = 0;
  return {
    getStats: () => ({ saveDepth, maxDepth }),
    imageSmoothingEnabled: false,
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1,
    lineCap: "butt",
    globalAlpha: 1,
    font: "",
    textAlign: "",
    textBaseline: "",
    fillRect() {},
    strokeRect() {},
    beginPath() {},
    closePath() {},
    moveTo() {},
    lineTo() {},
    arc() {},
    fill() {},
    stroke() {},
    save() {
      saveDepth += 1;
      if (saveDepth > maxDepth) maxDepth = saveDepth;
    },
    restore() {
      saveDepth -= 1;
    },
    translate() {},
    rotate() {},
    drawImage() {},
    fillText() {}
  };
}

test("AudioSystem handles missing AudioContext safely and supports mute, cooldown, and close", () => {
  const silent = new AudioSystem({ AudioContextClass: null });
  assert.equal(silent.playClick(), false);
  assert.equal(silent.playLevelComplete(), false);
  silent.destroy();

  const mock = createMockAudioContextClass();
  const audio = new AudioSystem({ AudioContextClass: mock.AudioContext });

  assert.equal(audio.playClick(), true);
  assert.equal(audio.playTargetLocked(), true);
  assert.equal(audio.playHazardHit(1000), true);
  assert.equal(audio.playHazardHit(1100), false); // cooldown-gated
  assert.equal(audio.playHazardHit(1300), true);
  assert.equal(audio.playLevelComplete(), true);

  audio.setMuted(true);
  assert.equal(audio.playClick(), false);
  assert.ok(mock.getStats().plays >= 5);

  audio.destroy();
  assert.equal(mock.getStats().closed, true);
});

test("60-second simulated Level 5 stress test runs cleanly with balanced canvas state", () => {
  const assets = new AssetLoader();
  for (const id of ["starfield", "sextant_ring", "sun", ...ORRERY_BODIES.map((b) => b.spriteId)]) {
    assets.images.set(id, { id });
  }
  const renderer = new Renderer(APP_CONFIG, assets);
  const ctx = createFullMockCtx();
  const win = { requestAnimationFrame: () => 1, cancelAnimationFrame: () => {} };
  const doc = { hidden: false, addEventListener() {}, removeEventListener() {} };

  const game = new Game({
    config: APP_CONFIG,
    canvasController: { ctx, contextLost: false, destroy() {} },
    renderer,
    assets,
    errorReporter: {
      errors: [],
      report(c, e) {
        this.errors.push({ c, e });
      }
    },
    targetWindow: win,
    targetDocument: doc
  });

  game.start();
  game.startLevel(5);

  const startMs = Date.now();
  const dt = 1 / 60;
  for (let i = 0; i < 3600; i += 1) {
    game.update(dt);
    if (i % 60 === 0) {
      game.render();
    }
    assert.ok(Number.isFinite(game.player.x) && Number.isFinite(game.player.y));
    assert.ok(Number.isFinite(game.shoals.integrity));
  }
  const elapsedMs = Date.now() - startMs;

  assert.equal(ctx.getStats().saveDepth, 0);
  assert.equal(game.errorReporter.errors.length, 0);
  assert.ok(elapsedMs < 2000, `Stress test took too long: ${elapsedMs}ms`);

  game.destroy();
});
