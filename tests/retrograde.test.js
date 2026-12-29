import test from "node:test";
import assert from "node:assert/strict";

import { shortestAngleDelta } from "../src/game/player.js";
import {
  getEpicycleBodyById,
  computeDeferentKinematics,
  computeBodyEpicycle
} from "../src/game/epicycles.js";
import { AlignmentSystem } from "../src/game/alignment.js";

test("mercury remains strictly prograde while venus, earth, and mars enter smooth retrograde", () => {
  const mercury = getEpicycleBodyById("mercury");
  for (let t = 0; t <= 40; t += 0.25) {
    const k = computeDeferentKinematics(mercury, t);
    assert.equal(k.isRetrograde, false);
    assert.ok(k.angularVelocity > 0);
  }

  for (const id of ["venus", "earth", "mars"]) {
    const body = getEpicycleBodyById(id);
    let sawPrograde = false;
    let sawRetrograde = false;
    for (let t = 0; t <= 40; t += 0.2) {
      const k = computeDeferentKinematics(body, t);
      if (k.angularVelocity > 0.05) sawPrograde = true;
      if (k.isRetrograde && k.angularVelocity < -0.05) sawRetrograde = true;
    }
    assert.equal(sawPrograde, true, `${id} should exhibit prograde motion`);
    assert.equal(sawRetrograde, true, `${id} should exhibit retrograde motion`);
  }
});

test("analytical angularVelocity matches numerical derivative of closed-form angle", () => {
  const eps = 1e-4;
  for (const id of ["mercury", "venus", "earth", "mars"]) {
    const body = getEpicycleBodyById(id);
    for (const t of [0.5, 4.2, 11.7, 23.4]) {
      const prev = computeDeferentKinematics(body, t - eps);
      const cur = computeDeferentKinematics(body, t);
      const next = computeDeferentKinematics(body, t + eps);
      const numDeriv = shortestAngleDelta(prev.angleRad, next.angleRad) / (2 * eps);
      assert.ok(
        Math.abs(numDeriv - cur.angularVelocity) < 1e-3,
        `${id} derivative mismatch at t=${t}: ${numDeriv} vs ${cur.angularVelocity}`
      );
    }
  }
});

test("retrograde transitions have zero position jumps across 60Hz ticks", () => {
  const mars = getEpicycleBodyById("mars");
  const dt = 1 / 60;
  let prev = computeBodyEpicycle(mars, 0, 640, 360);
  const maxStepRad = (mars.speedRadPerSec + mars.retroAmp + 0.05) * dt;

  for (let i = 1; i <= 1800; i += 1) {
    const cur = computeBodyEpicycle(mars, i * dt, 640, 360);
    const step = Math.abs(shortestAngleDelta(prev.deferentAngle, cur.deferentAngle));
    assert.ok(step <= maxStepRad, `Discontinuity detected at tick ${i}: ${step}`);
    assert.ok(Number.isFinite(cur.x) && Number.isFinite(cur.y));
    prev = cur;
  }
});

test("AlignmentSystem surfaces isTargetRetrograde accurately for Venus", () => {
  const sys = new AlignmentSystem(640, 360);
  sys.reset(2); // Level II targets Venus
  const venus = getEpicycleBodyById("venus");

  // Pick a time where sin(freq * t) === -1 -> peak retrograde
  const retroTime = (Math.PI * 1.5) / venus.retroFreq;
  sys.update(1 / 60, retroTime, { angleRad: 0, radius: 150, isLocking: false });
  assert.equal(sys.isTargetRetrograde, true);

  // Pick a time where sin(freq * t) === +1 -> peak prograde
  const proTime = (Math.PI * 0.5) / venus.retroFreq;
  sys.update(1 / 60, proTime, { angleRad: 0, radius: 150, isLocking: false });
  assert.equal(sys.isTargetRetrograde, false);
});
