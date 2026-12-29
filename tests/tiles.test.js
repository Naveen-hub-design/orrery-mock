import test from "node:test";
import assert from "node:assert/strict";

import {
  TILE_LEVEL_CONFIGS,
  TILE_STATES,
  TILE_TIMING,
  UnstableTileSystem,
  getTileDefs,
  isPlayerOnTile
} from "../src/game/tiles.js";

test("all 5 levels define valid escalating unstable floor tiles", () => {
  for (let id = 1; id <= 5; id += 1) {
    const defs = getTileDefs(id);
    assert.ok(defs.length >= 2);
    for (const def of defs) {
      assert.ok(def.innerRadius > 72);
      assert.ok(def.outerRadius < 304);
      assert.ok(def.outerRadius > def.innerRadius);
      assert.ok(def.arcSpanDeg > 0 && def.arcSpanDeg < 90);
    }
  }
  assert.ok(TILE_LEVEL_CONFIGS[5].length > TILE_LEVEL_CONFIGS[1].length);
});

test("tile collapses at exact 2.0s mark after first contact and progresses through all states", () => {
  const sys = new UnstableTileSystem();
  sys.reset(1);
  const tile = sys.tiles[0];
  const onTilePlayer = { angleRad: tile.angleRad, radius: tile.midRadius };

  assert.equal(tile.state, TILE_STATES.INTACT);
  assert.equal(isPlayerOnTile(onTilePlayer.angleRad, onTilePlayer.radius, tile), true);

  // First contact triggers WARNING immediately
  sys.update(0.1, onTilePlayer);
  assert.equal(tile.state, TILE_STATES.WARNING);
  assert.equal(sys.isOnWarningTile, true);

  // Step off tile; timer keeps advancing cleanly without resetting!
  sys.update(0.95, null); // total = 1.05s -> CRACKING
  assert.equal(tile.state, TILE_STATES.CRACKING);

  // Re-entering tile does NOT reset the timer
  sys.update(0.9, onTilePlayer); // total = 1.95s -> still CRACKING
  assert.equal(tile.state, TILE_STATES.CRACKING);

  // Crossing exact 2.0s mark -> COLLAPSING
  sys.update(0.06, null); // total = 2.01s -> COLLAPSING
  assert.equal(tile.state, TILE_STATES.COLLAPSING);
  assert.ok(tile.collapseProgress > 0 && tile.collapseProgress < 1);

  // Finish removal animation -> REMOVED
  sys.update(TILE_TIMING.REMOVE_ANIM_SEC, null);
  assert.equal(tile.state, TILE_STATES.REMOVED);
  assert.equal(sys.collapsedCount, 1);

  // Stepping over removed tile drains integrity and decays lock progress
  const shoals = { integrity: 1.0, depleted: false };
  const alignment = { lockProgress: 0.7 };
  sys.update(0.5, onTilePlayer, shoals, alignment);
  assert.equal(sys.isOverGap, true);
  assert.ok(shoals.integrity < 1.0);
  assert.ok(alignment.lockProgress < 0.7);
});

test("reset restores every tile to INTACT cleanly", () => {
  const sys = new UnstableTileSystem();
  sys.reset(2);
  const tile = sys.tiles[0];
  sys.update(3.0, { angleRad: tile.angleRad, radius: tile.midRadius });
  assert.equal(tile.state, TILE_STATES.REMOVED);

  sys.reset(2);
  assert.equal(sys.collapsedCount, 0);
  for (let i = 0; i < sys.activeCount; i += 1) {
    assert.equal(sys.tiles[i].state, TILE_STATES.INTACT);
    assert.equal(sys.tiles[i].elapsedSec, 0);
    assert.equal(sys.tiles[i].triggered, false);
  }
});
