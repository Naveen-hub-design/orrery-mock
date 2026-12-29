import test from "node:test";
import assert from "node:assert/strict";

import {
  ALIGNMENT_RULES,
  AlignmentSystem,
  computeAlignmentMetrics,
  getAlignmentRule,
  getBodyById,
  getBodyPosition
} from "../src/game/alignment.js";
import { normalizeAngle } from "../src/game/player.js";

test("all 5 levels have valid alignment rules with tightening tolerances", () => {
  for (let id = 1; id <= 5; id += 1) {
    const rule = getAlignmentRule(id);
    assert.ok(rule.targets.length >= 1);
    assert.ok(rule.angleToleranceDeg > 0 && rule.angleToleranceDeg <= 15);
    assert.ok(rule.radialTolerancePx > 0);
    assert.ok(rule.holdDurationSec > 0);
  }
  assert.ok(ALIGNMENT_RULES[4].angleToleranceDeg < ALIGNMENT_RULES[1].angleToleranceDeg);
  assert.equal(ALIGNMENT_RULES[5].targets.length, 4);
});

test("computeAlignmentMetrics wraps across 0/2pi and applies hysteresis", () => {
  const rule = { angleToleranceDeg: 5, radialTolerancePx: 20 };
  const targetPos = { angleRad: 0.02, radius: 200 };
  const nearEdgePlayer = {
    angleRad: normalizeAngle(-0.08), // ~5.73 deg away (outside 5 deg, inside 5 * 1.18 = 5.9 deg)
    radius: 200
  };

  const cold = computeAlignmentMetrics(nearEdgePlayer, targetPos, rule, false);
  assert.equal(cold.isAligned, false);

  const warm = computeAlignmentMetrics(nearEdgePlayer, targetPos, rule, true);
  assert.equal(warm.isAligned, true);
});

test("AlignmentSystem completes single-target Level I when aligned and holding lock", () => {
  const sys = new AlignmentSystem(640, 360);
  sys.reset(1);
  const body = getBodyById("mercury");
  const dt = 1 / 60;
  let simTime = 0;

  for (let i = 0; i < 60 && !sys.completed; i += 1) {
    simTime += dt;
    const pos = getBodyPosition(body, simTime, 640, 360);
    const player = {
      angleRad: pos.angleRad,
      radius: pos.radius,
      isLocking: true
    };
    sys.update(dt, simTime, player);
  }

  assert.equal(sys.completed, true);
  assert.equal(sys.lockedIds.has("mercury"), true);
  assert.equal(sys.timedOut, false);
});

test("AlignmentSystem decays lock progress smoothly when player drifts out", () => {
  const sys = new AlignmentSystem(640, 360);
  sys.reset(1);
  const body = getBodyById("mercury");
  const pos = getBodyPosition(body, 0.2, 640, 360);

  sys.update(0.3, 0.2, { angleRad: pos.angleRad, radius: pos.radius, isLocking: true });
  const peak = sys.lockProgress;
  assert.ok(peak > 0.3 && peak < 1);

  sys.update(0.15, 0.35, { angleRad: normalizeAngle(pos.angleRad + 1.5), radius: pos.radius, isLocking: false });
  assert.ok(sys.lockProgress < peak);
  assert.ok(sys.lockProgress >= 0);
});

test("AlignmentSystem completes all 4 sequential targets on Level V and handles timeout", () => {
  const sys = new AlignmentSystem(640, 360);
  sys.reset(5);
  const dt = 1 / 30;
  let simTime = 0;

  for (let i = 0; i < 200 && !sys.completed; i += 1) {
    simTime += dt;
    const pos = getBodyPosition(sys.activeBody, simTime, 640, 360);
    sys.update(dt, simTime, {
      angleRad: pos.angleRad,
      radius: pos.radius,
      isLocking: true
    });
  }

  assert.equal(sys.completed, true);
  assert.equal(sys.lockedIds.size, 4);

  // Timeout check on fresh Level V
  sys.reset(5);
  sys.update(0.1, 95, { angleRad: 0, radius: 100, isLocking: false });
  assert.equal(sys.timedOut, true);
  assert.equal(sys.remainingSec, 0);
});
