import test from "node:test";
import assert from "node:assert/strict";

import { PLAYER_CONFIG, SextantPlayer } from "../src/game/player.js";
import {
  CollisionSystem,
  HAZARD_TYPES,
  enforcePlayerBoundaries,
  sweptShoalHit,
  sweptTileHit
} from "../src/game/collision.js";

test("enforcePlayerBoundaries clamps radius and zeroes wall-directed velocity", () => {
  const player = new SextantPlayer(640, 360);
  player.radius = 50;
  player.radialVelocity = -120;
  assert.equal(enforcePlayerBoundaries(player), true);
  assert.equal(player.radius, PLAYER_CONFIG.minRadius);
  assert.equal(player.radialVelocity, 0);

  player.radius = 350;
  player.radialVelocity = 150;
  assert.equal(enforcePlayerBoundaries(player), true);
  assert.equal(player.radius, PLAYER_CONFIG.maxRadius);
  assert.equal(player.radialVelocity, 0);
});

test("sweptShoalHit and sweptTileHit catch fast tunneling jumps across narrow arcs", () => {
  const shoal = {
    radius: 180,
    innerRadius: 172,
    outerRadius: 188,
    angleRad: 1.0,
    halfArcRad: 0.12
  };
  // Endpoint is past the shoal, midpoint passes right through it!
  assert.equal(sweptShoalHit(1.0, 140, 1.0, 220, 10, shoal), true);
  assert.equal(sweptShoalHit(3.0, 140, 3.0, 220, 10, shoal), false);

  const tile = {
    innerRadius: 140,
    outerRadius: 165,
    angleRad: 0.5,
    halfArcRad: 0.15
  };
  assert.equal(sweptTileHit(0.5, 110, 0.5, 195, tile), true);
});

test("CollisionSystem unifies hazard state, hit cooldown, flash decay, and failure rules", () => {
  const sys = new CollisionSystem();
  const player = new SextantPlayer(640, 360);
  sys.reset(player);

  const shoals = {
    activeCount: 1,
    isColliding: true,
    depleted: false,
    items: [{ radius: 180, innerRadius: 170, outerRadius: 190, angleRad: player.angleRad, halfArcRad: 0.2, hit: false }]
  };
  const tiles = { activeCount: 0, isOverGap: false, tiles: [] };
  const alignment = { timedOut: false };

  sys.resolve(0.05, player, shoals, tiles, alignment);
  assert.equal(sys.lastHazard, HAZARD_TYPES.SHOAL);
  assert.equal(sys.isShoalHit, true);
  assert.equal(sys.totalHits, 1);
  assert.ok(sys.hitFlash > 0);
  assert.equal(sys.hasFailed, false);

  // Within cooldown, totalHits does not spam-increment
  sys.resolve(0.05, player, shoals, tiles, alignment);
  assert.equal(sys.totalHits, 1);

  // Clearing hazard decays flash cleanly
  shoals.isColliding = false;
  shoals.items[0].angleRad = (player.angleRad + Math.PI) % (Math.PI * 2);
  sys.resolve(0.2, player, shoals, tiles, alignment);
  assert.equal(sys.lastHazard, HAZARD_TYPES.NONE);
  assert.equal(sys.hitFlash, 0);

  // Depleted shoals or timeout sets unified hasFailed
  shoals.depleted = true;
  sys.resolve(0.016, player, shoals, tiles, alignment);
  assert.equal(sys.hasFailed, true);

  sys.reset(player);
  assert.equal(sys.totalHits, 0);
  assert.equal(sys.hasFailed, false);
  assert.equal(sys.hitFlash, 0);
});
