import test from "node:test";
import assert from "node:assert/strict";

import { APP_CONFIG } from "../src/config.js";
import { GAME_STATES } from "../src/core/state.js";
import { Game } from "../src/core/game.js";
import { getLevelConfig } from "../src/levels/index.js";
import { getBodyPosition, getBodyById } from "../src/game/alignment.js";
import { isPointInShoal } from "../src/game/shoals.js";
import { isPlayerOnTile, TILE_STATES } from "../src/game/tiles.js";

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

test("Level 1 startup places player safely clear of shoals and unstable tiles", () => {
  const cfg = getLevelConfig(1);
  assert.equal(cfg.id, 1);
  assert.equal(cfg.numeral, "I");
  assert.deepEqual(cfg.alignment.targets, ["mercury"]);

  const game = createTestGame();
  game.start();
  game.startLevel(1);

  assert.equal(game.state.phase, GAME_STATES.PLAYING);
  assert.equal(game.state.activeLevelId, 1);
  assert.equal(game.shoals.activeCount, 1);
  assert.equal(game.tiles.activeCount, 2);
  assert.equal(game.shoals.integrity, 1);

  // Starting position must be safe from immediate hazard
  assert.equal(
    isPointInShoal(game.player.angleRad, game.player.radius, game.player.sightRadius, game.shoals.items[0]),
    false
  );
  for (let i = 0; i < game.tiles.activeCount; i += 1) {
    assert.equal(isPlayerOnTile(game.player.angleRad, game.player.radius, game.tiles.tiles[i]), false);
  }
  game.destroy();
});

test("Level 1 supports tile 2s collapse, shoal failure to GAME_OVER, and clean restart", () => {
  const game = createTestGame();
  game.start();
  game.startLevel(1);

  // Trigger tile 0 collapse over 2.5s
  const tile = game.tiles.tiles[0];
  game.player.angleRad = tile.angleRad;
  game.player.radius = tile.midRadius;
  game.player._syncCartesian();
  game.update(0.1);
  assert.equal(tile.state, TILE_STATES.WARNING);

  // Step off tile and let 2.0s timer finish collapsing
  game.player.angleRad = tile.angleRad + Math.PI;
  game.player._syncCartesian();
  for (let i = 0; i < 150; i += 1) game.update(1 / 60);
  assert.equal(tile.state, TILE_STATES.REMOVED);

  // Ride active shoal until hull depletes -> GAME_OVER
  for (let i = 0; i < 240 && game.state.phase === GAME_STATES.PLAYING; i += 1) {
    const s = game.shoals.items[0];
    game.player.angleRad = s.angleRad;
    game.player.radius = s.radius;
    game.player._syncCartesian();
    game.update(1 / 60);
  }
  assert.equal(game.state.phase, GAME_STATES.GAME_OVER);
  assert.equal(game.shoals.depleted, true);

  // Restart resets Level 1 completely
  game.restart();
  assert.equal(game.state.phase, GAME_STATES.PLAYING);
  assert.equal(game.shoals.integrity, 1);
  assert.equal(game.shoals.depleted, false);
  assert.equal(game.tiles.tiles[0].state, TILE_STATES.INTACT);
  assert.equal(game.errorReporter.errors.length, 0);
  game.destroy();
});

test("Level 1 completes cleanly when locking onto Mercury", () => {
  const game = createTestGame();
  game.start();
  game.startLevel(1);
  const mercury = getBodyById("mercury");
  const dt = 1 / 60;

  for (let i = 0; i < 120 && game.state.phase === GAME_STATES.PLAYING; i += 1) {
    const nextTime = game.state.simTimeSec + dt;
    const pos = getBodyPosition(mercury, nextTime, 640, 360);
    game.player.angleRad = pos.angleRad;
    game.player.radius = pos.radius;
    game.player.isLocking = true;
    game.player._syncCartesian();
    game.update(dt);
  }

  assert.equal(game.state.phase, GAME_STATES.LEVEL_COMPLETE);
  assert.equal(game.alignment.completed, true);
  assert.equal(game.alignment.lockedIds.has("mercury"), true);
  assert.equal(game.errorReporter.errors.length, 0);
  game.destroy();
});
