import { normalizeAngle, shortestAngleDelta } from "./player.js";

export const SHOAL_LEVEL_CONFIGS = Object.freeze({
  1: Object.freeze([
    Object.freeze({
      id: "l1_outer",
      baseRadius: 176,
      thickness: 16,
      arcSpanDeg: 34,
      startAngleRad: 0.9,
      angularSpeedRadPerSec: 0.22,
      radialAmplitude: 4,
      radialFreq: 0.6
    })
  ]),
  2: Object.freeze([
    Object.freeze({
      id: "l2_inner",
      baseRadius: 122,
      thickness: 15,
      arcSpanDeg: 36,
      startAngleRad: 2.2,
      angularSpeedRadPerSec: -0.3,
      radialAmplitude: 4,
      radialFreq: 0.75
    }),
    Object.freeze({
      id: "l2_outer",
      baseRadius: 238,
      thickness: 18,
      arcSpanDeg: 40,
      startAngleRad: 5.1,
      angularSpeedRadPerSec: 0.24,
      radialAmplitude: 5,
      radialFreq: 0.55
    })
  ]),
  3: Object.freeze([
    Object.freeze({
      id: "l3_mid_a",
      baseRadius: 182,
      thickness: 17,
      arcSpanDeg: 42,
      startAngleRad: 0.4,
      angularSpeedRadPerSec: 0.34,
      radialAmplitude: 6,
      radialFreq: 0.85
    }),
    Object.freeze({
      id: "l3_mid_b",
      baseRadius: 248,
      thickness: 18,
      arcSpanDeg: 44,
      startAngleRad: 3.5,
      angularSpeedRadPerSec: -0.28,
      radialAmplitude: 6,
      radialFreq: 0.7
    })
  ]),
  4: Object.freeze([
    Object.freeze({
      id: "l4_a",
      baseRadius: 126,
      thickness: 16,
      arcSpanDeg: 40,
      startAngleRad: 1.1,
      angularSpeedRadPerSec: -0.4,
      radialAmplitude: 5,
      radialFreq: 0.9
    }),
    Object.freeze({
      id: "l4_b",
      baseRadius: 186,
      thickness: 18,
      arcSpanDeg: 46,
      startAngleRad: 3.8,
      angularSpeedRadPerSec: 0.36,
      radialAmplitude: 6,
      radialFreq: 0.8
    }),
    Object.freeze({
      id: "l4_c",
      baseRadius: 252,
      thickness: 18,
      arcSpanDeg: 48,
      startAngleRad: 5.6,
      angularSpeedRadPerSec: -0.31,
      radialAmplitude: 6,
      radialFreq: 0.65
    })
  ]),
  5: Object.freeze([
    Object.freeze({
      id: "l5_a",
      baseRadius: 122,
      thickness: 15,
      arcSpanDeg: 38,
      startAngleRad: 0.2,
      angularSpeedRadPerSec: 0.46,
      radialAmplitude: 5,
      radialFreq: 1.0
    }),
    Object.freeze({
      id: "l5_b",
      baseRadius: 182,
      thickness: 16,
      arcSpanDeg: 42,
      startAngleRad: 2.3,
      angularSpeedRadPerSec: -0.41,
      radialAmplitude: 6,
      radialFreq: 0.9
    }),
    Object.freeze({
      id: "l5_c",
      baseRadius: 244,
      thickness: 18,
      arcSpanDeg: 46,
      startAngleRad: 4.1,
      angularSpeedRadPerSec: 0.35,
      radialAmplitude: 6,
      radialFreq: 0.78
    }),
    Object.freeze({
      id: "l5_d",
      baseRadius: 292,
      thickness: 14,
      arcSpanDeg: 40,
      startAngleRad: 5.8,
      angularSpeedRadPerSec: -0.33,
      radialAmplitude: 4,
      radialFreq: 0.7
    })
  ])
});

const DEG_TO_RAD = Math.PI / 180;
const INTEGRITY_DRAIN_PER_SEC = 0.42;
const INTEGRITY_REGEN_PER_SEC = 0.04;

export function getShoalDefs(levelId) {
  return SHOAL_LEVEL_CONFIGS[levelId] || SHOAL_LEVEL_CONFIGS[1];
}

export function createShoalBuffer(maxCount = 4) {
  const buf = [];
  for (let i = 0; i < maxCount; i += 1) {
    buf.push({
      id: "",
      radius: 0,
      thickness: 0,
      angleRad: 0,
      halfArcRad: 0,
      innerRadius: 0,
      outerRadius: 0,
      hit: false
    });
  }
  return buf;
}

export function isPointInShoal(playerAngleRad, playerRadius, sightRadius, shoal) {
  if (!shoal || shoal.radius <= 0) return false;
  const rInner = shoal.innerRadius - sightRadius * 0.55;
  const rOuter = shoal.outerRadius + sightRadius * 0.55;
  if (playerRadius < rInner || playerRadius > rOuter) {
    return false;
  }

  const arcMargin = (sightRadius * 0.5) / Math.max(1, shoal.radius);
  const delta = Math.abs(shortestAngleDelta(playerAngleRad, shoal.angleRad));
  return delta <= shoal.halfArcRad + arcMargin;
}

export class ShoalSystem {
  constructor() {
    this.levelId = 1;
    this.defs = getShoalDefs(1);
    this.items = createShoalBuffer(6);
    this.activeCount = this.defs.length;

    this.isColliding = false;
    this.integrity = 1;
    this.hitCount = 0;
    this.depleted = false;
    this._wasColliding = false;
    this._syncPositions(0);
  }

  reset(levelId = this.levelId) {
    this.levelId = levelId;
    this.defs = getShoalDefs(levelId);
    this.activeCount = this.defs.length;
    this.isColliding = false;
    this.integrity = 1;
    this.hitCount = 0;
    this.depleted = false;
    this._wasColliding = false;
    this._syncPositions(0);
  }

  _syncPositions(simTimeSec) {
    const safeTime = Number.isFinite(simTimeSec) ? simTimeSec : 0;
    for (let i = 0; i < this.defs.length; i += 1) {
      const def = this.defs[i];
      const item = this.items[i];
      const radius = def.baseRadius + Math.sin(safeTime * def.radialFreq) * def.radialAmplitude;
      const halfThick = def.thickness * 0.5;

      item.id = def.id;
      item.radius = radius;
      item.thickness = def.thickness;
      item.angleRad = normalizeAngle(def.startAngleRad + safeTime * def.angularSpeedRadPerSec);
      item.halfArcRad = def.arcSpanDeg * 0.5 * DEG_TO_RAD;
      item.innerRadius = radius - halfThick;
      item.outerRadius = radius + halfThick;
      item.hit = false;
    }
  }

  update(dtSec, simTimeSec, player = null, alignment = null) {
    this._syncPositions(simTimeSec);
    this.isColliding = false;

    if (!player || dtSec <= 0 || this.depleted) {
      return;
    }

    for (let i = 0; i < this.activeCount; i += 1) {
      const item = this.items[i];
      if (isPointInShoal(player.angleRad, player.radius, player.sightRadius, item)) {
        item.hit = true;
        this.isColliding = true;
      }
    }

    if (this.isColliding) {
      if (!this._wasColliding) {
        this.hitCount += 1;
      }
      this.integrity = Math.max(0, this.integrity - INTEGRITY_DRAIN_PER_SEC * dtSec);
      if (alignment && alignment.lockProgress > 0) {
        alignment.lockProgress = Math.max(0, alignment.lockProgress - dtSec * 0.75);
      }
      if (this.integrity <= 0) {
        this.depleted = true;
      }
    } else if (this.integrity < 1) {
      this.integrity = Math.min(1, this.integrity + INTEGRITY_REGEN_PER_SEC * dtSec);
    }

    this._wasColliding = this.isColliding;
  }
}
