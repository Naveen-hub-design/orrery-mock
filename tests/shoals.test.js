import test from "node:test";
import assert from "node:assert/strict";

import { normalizeAngle } from "../src/game/player.js";
import {
  SHOAL_LEVEL_CONFIGS,
  ShoalSystem,
  getShoalDefs,
  isPointInShoal
} from "../src/game/shoals.js";

test("all 5 levels define valid escalating sea shoal configurations", () => {
  for (let id = 1; id <= 5; id += 1) {
    const defs = getShoalDefs(id);
    assert.ok(defs.length >= 1);
    for (const def of defs) {
      assert.ok(def.baseRadius > 72 && def.baseRadius < 304);
      assert.ok(def.thickness > 0);
      assert.ok(def.arcSpanDeg > 0 && def.arcSpanDeg < 120);
      assert.ok(Number.isFinite(def.angularSpeedRadPerSec));
    }
  }
  assert.ok(SHOAL_LEVEL_CONFIGS[5].length >= SHOAL_LEVEL_CONFIGS[1].length);
});

test("isPointInShoal accurately detects overlap across 0/2pi wrap-around", () => {
  const shoal = {
    radius: 180,
    innerRadius: 170,
    outerRadius: 190,
    angleRad: 0.05,
    halfArcRad: 0.2
  };

  assert.equal(isPointInShoal(normalizeAngle(-0.05), 180, 12, shoal), true);
  assert.equal(isPointInShoal(Math.PI, 180, 12, shoal), false);
  assert.equal(isPointInShoal(0.05, 250, 12, shoal), false);
});

test("ShoalSystem updates predictably, reuses buffer, drains integrity on hit, and depletes", () => {
  const sys = new ShoalSystem();
  sys.reset(1);
  const firstRef = sys.items[0];
  const startAngle = firstRef.angleRad;

  sys.update(1 / 60, 2.0, null, null);
  assert.equal(sys.items[0], firstRef);
  assert.notEqual(sys.items[0].angleRad, startAngle);

  // Place player directly inside active shoal -> triggers hit, drains integrity, reduces lockProgress
  const alignment = { lockProgress: 0.8 };
  const s = sys.items[0];
  sys.update(0.25, 2.0, { angleRad: s.angleRad, radius: s.radius, sightRadius: 16 }, alignment);
  assert.equal(sys.isColliding, true);
  assert.equal(sys.hitCount, 1);
  assert.ok(sys.integrity < 1);
  assert.ok(alignment.lockProgress < 0.8);

  // Drain to zero -> depleted
  for (let i = 0; i < 20 && !sys.depleted; i += 1) {
    const cur = sys.items[0];
    sys.update(0.2, 2.0, { angleRad: cur.angleRad, radius: cur.radius, sightRadius: 16 }, null);
  }
  assert.equal(sys.depleted, true);
  assert.equal(sys.integrity, 0);

  // Reset restores full integrity cleanly
  sys.reset(3);
  assert.equal(sys.integrity, 1);
  assert.equal(sys.hitCount, 0);
  assert.equal(sys.depleted, false);
  assert.equal(sys.activeCount, SHOAL_LEVEL_CONFIGS[3].length);
});
