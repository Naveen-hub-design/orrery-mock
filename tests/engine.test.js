import test from "node:test";
import assert from "node:assert/strict";

import { APP_CONFIG } from "../src/config.js";
import { GAME_STATES, GameStateMachine } from "../src/core/state.js";
import { InputManager } from "../src/core/input.js";
import { AssetLoader } from "../src/core/assets.js";
import { Game } from "../src/core/game.js";

function createFakeTarget() {
  const listeners = new Map();
  return {
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(fn);
    },
    removeEventListener(type, fn) {
      listeners.get(type)?.delete(fn);
    },
    emit(type, event = {}) {
      for (const fn of listeners.get(type) || []) {
        fn(event);
      }
    },
    listenerCount(type) {
      return listeners.get(type)?.size || 0;
    },
    getBoundingClientRect() {
      return { left: 0, top: 0, width: 640, height: 360 };
    }
  };
}

function createFakeRaf() {
  let nextId = 1;
  const callbacks = new Map();
  return {
    requestAnimationFrame(cb) {
      const id = nextId++;
      callbacks.set(id, cb);
      return id;
    },
    cancelAnimationFrame(id) {
      callbacks.delete(id);
    },
    step(timestampMs) {
      const batch = [...callbacks.entries()];
      callbacks.clear();
      for (const [, cb] of batch) cb(timestampMs);
    },
    get pendingCount() {
      return callbacks.size;
    }
  };
}

test("GameStateMachine validates transitions and supports unsubscribe", () => {
  const sm = new GameStateMachine(GAME_STATES.LOADING);
  const log = [];
  const unsub = sm.subscribe((next, prev) => log.push(`${prev}->${next}`));

  assert.throws(() => sm.transition(GAME_STATES.PAUSED), /Invalid state transition/);
  sm.transition(GAME_STATES.MENU);
  sm.transition(GAME_STATES.PLAYING);
  sm.transition(GAME_STATES.PAUSED);
  unsub();
  sm.transition(GAME_STATES.PLAYING);

  assert.deepEqual(log, ["loading->menu", "menu->playing", "playing->paused"]);
  assert.equal(sm.current, GAME_STATES.PLAYING);
});

test("InputManager tracks keyboard edges, maps pointer coords, and cleans up listeners", () => {
  const win = createFakeTarget();
  const canvas = createFakeTarget();
  const input = new InputManager({
    canvas,
    logicalWidth: 1280,
    logicalHeight: 720,
    targetWindow: win
  });

  let prevented = false;
  win.emit("keydown", { code: "ArrowRight", repeat: false, preventDefault: () => { prevented = true; } });
  assert.equal(prevented, true);
  assert.equal(input.isKeyDown("ArrowRight"), true);
  assert.equal(input.wasKeyPressed("ArrowRight"), true);

  canvas.emit("pointermove", { clientX: 320, clientY: 180 });
  assert.equal(input.pointer.x, 640);
  assert.equal(input.pointer.y, 360);

  canvas.emit("pointerdown", { clientX: 320, clientY: 180, button: 0 });
  assert.equal(input.pointer.isDown, true);
  assert.equal(input.pointer.justPressed, true);

  input.endFrame();
  assert.equal(input.wasKeyPressed("ArrowRight"), false);
  assert.equal(input.isKeyDown("ArrowRight"), true);
  assert.equal(input.pointer.justPressed, false);

  win.emit("keyup", { code: "ArrowRight" });
  assert.equal(input.isKeyDown("ArrowRight"), false);
  assert.equal(input.wasKeyReleased("ArrowRight"), true);

  input.destroy();
  assert.equal(win.listenerCount("keydown"), 0);
  assert.equal(canvas.listenerCount("pointermove"), 0);
});

test("Game loop handles initialization, visibility pause, input, repeated restarts, and destroy", () => {
  const raf = createFakeRaf();
  const win = createFakeTarget();
  win.requestAnimationFrame = raf.requestAnimationFrame;
  win.cancelAnimationFrame = raf.cancelAnimationFrame;

  const doc = createFakeTarget();
  doc.hidden = false;

  const canvas = createFakeTarget();
  const input = new InputManager({
    canvas,
    logicalWidth: 1280,
    logicalHeight: 720,
    targetWindow: win
  });

  let renderedCount = 0;
  let canvasDestroyed = false;
  const assets = new AssetLoader();
  const errorReporter = {
    last: null,
    report(ctx, err) {
      this.last = { ctx, err };
    }
  };

  const game = new Game({
    config: APP_CONFIG,
    canvasController: {
      ctx: {},
      contextLost: false,
      destroy() {
        canvasDestroyed = true;
      }
    },
    renderer: {
      render() {
        renderedCount += 1;
      }
    },
    assets,
    input,
    errorReporter,
    targetWindow: win,
    targetDocument: doc
  });

  game.start();
  assert.equal(game.state.phase, GAME_STATES.MENU);
  game.setState(GAME_STATES.PLAYING);
  assert.equal(raf.pendingCount, 1);

  // Advance frames at 60Hz
  raf.step(1000);
  raf.step(1017);
  raf.step(1034);
  assert.equal(renderedCount, 3);
  assert.ok(game.state.simTimeSec > 0);

  // Simulate tab hidden (no sim advance, no dt spike on resume)
  doc.hidden = true;
  doc.emit("visibilitychange");
  const simBeforeHidden = game.state.simTimeSec;
  raf.step(5000);
  assert.equal(game.state.simTimeSec, simBeforeHidden);

  doc.hidden = false;
  doc.emit("visibilitychange");
  raf.step(5016);
  assert.equal(game.state.simTimeSec, simBeforeHidden);

  // Pause via keyboard P
  win.emit("keydown", { code: "KeyP", repeat: false, preventDefault() {} });
  raf.step(5033);
  assert.equal(game.state.phase, GAME_STATES.PAUSED);

  // Repeated restart cycles leave exactly 1 active RAF callback
  for (let i = 1; i <= 5; i += 1) {
    game.restart();
    assert.equal(game.state.phase, GAME_STATES.PLAYING);
    assert.equal(game.state.restartCount, i);
    assert.equal(game.state.simTimeSec, 0);
    assert.equal(raf.pendingCount, 1);
  }

  game.destroy();
  assert.equal(raf.pendingCount, 0);
  assert.equal(canvasDestroyed, true);
  assert.equal(errorReporter.last, null);
  assert.equal(doc.listenerCount("visibilitychange"), 0);
});

test("AssetLoader caches duplicate IDs and disposes resources cleanly", async () => {
  let fetches = 0;
  const loader = new AssetLoader({
    fetchImpl: async (url) => {
      fetches += 1;
      if (url.includes("manifest")) {
        return {
          ok: true,
          json: async () => ({
            version: 1,
            images: [{ id: "bg", src: "bg.png" }],
            data: [{ id: "cfg", src: "cfg.json" }]
          })
        };
      }
      return { ok: true, json: async () => ({ ok: true }) };
    },
    imageLoader: async () => ({ src: "bg.png" })
  });

  await loader.loadManifest("./assets/manifest.json");
  await loader.loadManifest("./assets/manifest.json");
  assert.equal(fetches, 3); // 2 manifest fetches + 1 data fetch (cached second time)
  assert.ok(loader.getImage("bg"));
  assert.deepEqual(loader.getData("cfg"), { ok: true });

  loader.dispose();
  assert.equal(loader.getImage("bg"), null);
  assert.equal(loader.getData("cfg"), null);
});
