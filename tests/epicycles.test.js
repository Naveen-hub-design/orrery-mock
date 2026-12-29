import test from "node:test";
import assert from "node:assert/strict";

import { PLAYER_CONFIG } from "../src/game/player.js";
import {
  EPICYCLE_BODIES,
  computeBodyEpicycle,
  createEpicycleStateBuffer,
  computeEpicycles
} from "../src/game/epicycles.js";
import { getBodyById, getBodyPosition } from "../src/game/alignment.js";

test("epicycle swept bands never overlap and stay inside player bounds", () => {
  const sorted = [...EPICYCLE_BODIES].sort((a, b) => a.deferentRadius - b.deferentRadius);
  for (let i = 0; i < sorted.length; i += 1) {
    const body = sorted[i];
    const minR = body.deferentRadius - body.epicycleRadius;
    const maxR = body.deferentRadius + body.epicycleRadius;
    assert.ok(minR >= PLAYER_CONFIG.minRadius, `${body.id} inner sweep violates minRadius`);
    assert.ok(maxR <= PLAYER_CONFIG.maxRadius, `${body.id} outer sweep violates maxRadius`);

    if (i > 0) {
      const prevMaxR = sorted[i - 1].deferentRadius + sorted[i - 1].epicycleRadius;
      assert.ok(minR > prevMaxR, `${body.id} overlaps ${sorted[i - 1].id}`);
    }
  }
});

test("computeBodyEpicycle preserves exact arm lengths and finite normalized angles", () => {
  const cx = 640;
  const cy = 360;
  for (const t of [0, 1.5, 12.3, 1000]) {
    for (const body of EPICYCLE_BODIES) {
      const kin = computeBodyEpicycle(body, t, cx, cy);
      const pivotDist = Math.hypot(kin.pivotX - cx, kin.pivotY - cy);
      const armLen = Math.hypot(kin.x - kin.pivotX, kin.y - kin.pivotY);

      assert.ok(Math.abs(pivotDist - body.deferentRadius) < 1e-6);
      assert.ok(Math.abs(armLen - body.epicycleRadius) < 1e-6);
      assert.ok(kin.angleRad >= 0 && kin.angleRad < Math.PI * 2);
      assert.ok(Number.isFinite(kin.x) && Number.isFinite(kin.y));
    }
  }
});

test("alignment getBodyPosition matches epicycle arm tip 1:1", () => {
  const body = getBodyById("earth");
  const pos = getBodyPosition(body, 7.25, 640, 360);
  const epi = computeBodyEpicycle(body, 7.25, 640, 360);

  assert.ok(Math.abs(pos.x - epi.x) < 1e-9);
  assert.ok(Math.abs(pos.y - epi.y) < 1e-9);
  assert.ok(Math.abs(pos.angleRad - epi.angleRad) < 1e-9);
  assert.ok(Math.abs(pos.radius - epi.radius) < 1e-9);
});

test("computeEpicycles reuses pre-allocated buffer cleanly", () => {
  const buffer = createEpicycleStateBuffer();
  const ref0 = buffer[0];
  computeEpicycles(3.5, 640, 360, buffer);
  assert.equal(buffer[0], ref0);
  assert.equal(buffer.length, EPICYCLE_BODIES.length);
  assert.ok(buffer[0].radius > 0);
});
