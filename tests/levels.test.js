import test from "node:test";
import assert from "node:assert/strict";

import { APP_CONFIG } from "../src/config.js";
import { GAME_STATES } from "../src/core/state.js";
import { Game } from "../src/core/game.js";
import { ProgressionTracker } from "../src/core/progression.js";
import { getAllLevelIds, getLevelConfig } from "../src/levels/index.js";
import { getBodyPosition } from "../src/game/alignment.js";
import { isPointInShoal } from "../src/game/shoals.js";
import { isPlayerOnTile } from "../src/game/tiles.js";

function createTestGame() {
  const win = {
    requestAnimationFrame: () => 1,
    cancelAnimationFrame: () => {}
  };
  const doc = {
    hidden: false,
    addEventListener() {},
    removeEventListener() {}
  };
  return new Game({
    config: APP_CONFIG,
    canvasController: { ctx: {}, contextLost: false, destroy() {} },
    renderer: { render() {} },
    assets: { dispose() {} },
    errorReporter: {
      errors: [],
      report(ctx, err) {
        this.errors.push({ ctx, err });
      }
    },
    targetWindow: win,
    targetDocument: doc
  });
}

test("all 5 levels have valid configs and safe starting positions clear of hazards", () => {
  const ids = getAllLevelIds();
  assert.deepEqual(ids, [1, 2, 3, 4, 5]);
  const themes = new Set();
  const geometries = new Set();
  for (const id of ids) {
    const cfg = getLevelConfig(id);
    themes.add(cfg.theme.id);
    geometries.add(cfg.theme.geometry);
  }
  assert.equal(themes.size, 5, "All 5 levels must have unique visual themes");
  assert.equal(geometries.size, 5, "All 5 levels must have unique chart geometries");

  const game = createTestGame();
  game.start();

  for (const id of ids) {
    const cfg = getLevelConfig(id);
    assert.equal(cfg.id, id);
    assert.ok(cfg.playerStart, `Level ${id} missing playerStart`);
    game.startLevel(id);

    for (let i = 0; i < game.shoals.activeCount; i += 1) {
      assert.equal(
        isPointInShoal(
          game.player.angleRad,
          game.player.radius,
          game.player.sightRadius,
          game.shoals.items[i]
        ),
        false,
        `Level ${id} spawns player inside shoal ${game.shoals.items[i].id}`
      );
    }

    for (let i = 0; i < game.tiles.activeCount; i += 1) {
      assert.equal(
        isPlayerOnTile(game.player.angleRad, game.player.radius, game.tiles.tiles[i]),
        false,
        `Level ${id} spawns player on tile ${game.tiles.tiles[i].id}`
      );
    }
  }
  game.destroy();
});

test("all 5 levels are completable in sequence with automatic unlocking and best times", () => {
  const game = createTestGame();
  game.start();
  const dt = 1 / 60;

  assert.equal(game.progression.maxUnlockedLevel, 1);

  for (let id = 1; id <= 5; id += 1) {
    game.startLevel(id);
    assert.equal(game.state.phase, GAME_STATES.PLAYING);

    for (let step = 0; step < 600 && game.state.phase === GAME_STATES.PLAYING; step += 1) {
      const tempo = game.state.levelConfig?.mechanics?.orbitTempo || 1.0;
      const nextWorldTime = game.state.worldTimeSec + dt * tempo;
      const pos = getBodyPosition(game.alignment.activeBody, nextWorldTime, 640, 360);
      game.player.angleRad = pos.angleRad;
      game.player.radius = pos.radius;
      game.player.isLocking = true;
      game.player._syncCartesian();
      game.update(dt);
    }

    assert.equal(game.state.phase, GAME_STATES.LEVEL_COMPLETE, `Level ${id} failed to complete`);
    assert.equal(game.progression.isCompleted(id), true);
    assert.ok(game.progression.getBestTime(id) > 0);
    if (id < 5) {
      assert.equal(game.progression.isUnlocked(id + 1), true);
    }
  }

  assert.equal(game.errorReporter.errors.length, 0);
  game.destroy();
});

test("Level 5 enforces 90s timeout to GAME_OVER and restarts cleanly", () => {
  const game = createTestGame();
  game.start();
  game.startLevel(5);

  game.state.simTimeSec = 91;
  game.update(1 / 60);
  assert.equal(game.state.phase, GAME_STATES.GAME_OVER);
  assert.equal(game.alignment.timedOut, true);

  game.restart();
  assert.equal(game.state.phase, GAME_STATES.PLAYING);
  assert.equal(game.alignment.timedOut, false);
  assert.equal(game.alignment.lockedIds.size, 0);
  assert.equal(game.shoals.integrity, 1);
  game.destroy();
});

test("ProgressionTracker persists and recovers cleanly using storage", () => {
  const store = new Map();
  const fakeStorage = {
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, v) => store.set(k, v)
  };

  const p1 = new ProgressionTracker(5, fakeStorage);
  p1.recordCompletion(1, 14.5);
  p1.recordCompletion(1, 9.2);
  assert.equal(p1.maxUnlockedLevel, 2);
  assert.equal(p1.getBestTime(1), 9.2);

  const p2 = new ProgressionTracker(5, fakeStorage);
  assert.equal(p2.maxUnlockedLevel, 2);
  assert.equal(p2.isCompleted(1), true);
  assert.equal(p2.getBestTime(1), 9.2);
});
