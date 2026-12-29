import { shortestAngleDelta } from "./player.js";
import {
  getEpicycleBodyById,
  computeBodyEpicycle
} from "./epicycles.js";

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

export const ALIGNMENT_RULES = Object.freeze({
  1: Object.freeze({
    targets: Object.freeze(["mercury"]),
    angleToleranceDeg: 7.0,
    radialTolerancePx: 26,
    holdDurationSec: 0.65,
    decayRate: 0.9,
    timeLimitSec: 0
  }),
  2: Object.freeze({
    targets: Object.freeze(["venus"]),
    angleToleranceDeg: 5.8,
    radialTolerancePx: 22,
    holdDurationSec: 0.8,
    decayRate: 1.0,
    timeLimitSec: 0
  }),
  3: Object.freeze({
    targets: Object.freeze(["venus", "earth"]),
    angleToleranceDeg: 5.0,
    radialTolerancePx: 20,
    holdDurationSec: 0.78,
    decayRate: 1.05,
    timeLimitSec: 0
  }),
  4: Object.freeze({
    targets: Object.freeze(["mars"]),
    angleToleranceDeg: 4.4,
    radialTolerancePx: 18,
    holdDurationSec: 1.0,
    decayRate: 1.15,
    timeLimitSec: 0
  }),
  5: Object.freeze({
    targets: Object.freeze(["mercury", "venus", "earth", "mars"]),
    angleToleranceDeg: 4.8,
    radialTolerancePx: 20,
    holdDurationSec: 0.7,
    decayRate: 1.1,
    timeLimitSec: 90
  })
});

const HYSTERESIS_FACTOR = 1.18;

export function getBodyById(bodyId) {
  return getEpicycleBodyById(bodyId);
}

export function getAlignmentRule(levelId) {
  return ALIGNMENT_RULES[levelId] || ALIGNMENT_RULES[1];
}

export function getBodyPosition(body, simTimeSec, centerX, centerY) {
  const epi = computeBodyEpicycle(body, simTimeSec, centerX, centerY);
  return {
    angleRad: epi.angleRad,
    radius: epi.radius,
    x: epi.x,
    y: epi.y,
    pivotX: epi.pivotX,
    pivotY: epi.pivotY,
    angularVelocity: epi.angularVelocity,
    isRetrograde: epi.isRetrograde
  };
}

export function computeAlignmentMetrics(player, targetPos, rule, wasAligned = false, out = null) {
  const angleDiffRad = shortestAngleDelta(player.angleRad, targetPos.angleRad);
  const angleErrorRad = Math.abs(angleDiffRad);
  const angleErrorDeg = angleErrorRad * RAD_TO_DEG;
  const radialErrorPx = Math.abs(player.radius - targetPos.radius);

  const tolScale = wasAligned ? HYSTERESIS_FACTOR : 1.0;
  const angleTolRad = rule.angleToleranceDeg * DEG_TO_RAD * tolScale;
  const radialTolPx = rule.radialTolerancePx * tolScale;

  const isAngleAligned = angleErrorRad <= angleTolRad;
  const isRadialAligned = radialErrorPx <= radialTolPx;
  const isAligned = isAngleAligned && isRadialAligned;

  const result = out || {
    angleDiffRad: 0,
    angleErrorRad: 0,
    angleErrorDeg: 0,
    radialErrorPx: 0,
    isAngleAligned: false,
    isRadialAligned: false,
    isAligned: false
  };
  result.angleDiffRad = angleDiffRad;
  result.angleErrorRad = angleErrorRad;
  result.angleErrorDeg = angleErrorDeg;
  result.radialErrorPx = radialErrorPx;
  result.isAngleAligned = isAngleAligned;
  result.isRadialAligned = isRadialAligned;
  result.isAligned = isAligned;
  return result;
}

export class AlignmentSystem {
  constructor(centerX, centerY) {
    this.centerX = centerX;
    this.centerY = centerY;

    // Pre-allocated public state read by renderer, HUD, and Game
    this.levelId = 1;
    this.rule = getAlignmentRule(1);
    this.targetIndex = 0;
    this.lockedIds = new Set();
    this.activeTargetId = this.rule.targets[0];
    this.activeBody = getBodyById(this.activeTargetId);
    this.targetX = centerX;
    this.targetY = centerY;
    this.targetAngleRad = 0;
    this.targetRadius = this.activeBody.orbitRadius;

    this.angleDiffRad = 0;
    this.angleErrorDeg = 0;
    this.radialErrorPx = 0;
    this.isAngleAligned = false;
    this.isRadialAligned = false;
    this.isAligned = false;
    this.isTargetRetrograde = false;
    this.lockProgress = 0;
    this.justLockedTarget = false;
    this.completed = false;
    this.timedOut = false;
    this.remainingSec = 0;

    // Pre-allocated scratch buffers (zero per-frame allocations)
    this._targetScratch = {
      id: "",
      deferentAngle: 0,
      angularVelocity: 0,
      isRetrograde: false,
      epiAngle: 0,
      pivotX: 0,
      pivotY: 0,
      x: 0,
      y: 0,
      angleRad: 0,
      radius: 0,
      epicycleRadius: 0
    };
    this._metricsScratch = {
      angleDiffRad: 0,
      angleErrorRad: 0,
      angleErrorDeg: 0,
      radialErrorPx: 0,
      isAngleAligned: false,
      isRadialAligned: false,
      isAligned: false
    };
  }

  reset(levelId = this.levelId) {
    this.levelId = levelId;
    this.rule = getAlignmentRule(levelId);
    this.targetIndex = 0;
    this.lockedIds.clear();
    this.activeTargetId = this.rule.targets[0];
    this.activeBody = getBodyById(this.activeTargetId);
    this.angleDiffRad = 0;
    this.angleErrorDeg = 0;
    this.radialErrorPx = 0;
    this.isAngleAligned = false;
    this.isRadialAligned = false;
    this.isAligned = false;
    this.isTargetRetrograde = false;
    this.lockProgress = 0;
    this.justLockedTarget = false;
    this.completed = false;
    this.timedOut = false;
    this.remainingSec = this.rule.timeLimitSec || 0;
  }

  update(dtSec, simTimeSec, player, mechanics = null, worldTimeSec = simTimeSec) {
    this.justLockedTarget = false;
    if (this.completed || this.timedOut || !player || dtSec <= 0) {
      return;
    }

    if (this.rule.timeLimitSec > 0) {
      this.remainingSec = Math.max(0, this.rule.timeLimitSec - simTimeSec);
      if (this.remainingSec <= 0) {
        this.timedOut = true;
        return;
      }
    }

    const targetPos = computeBodyEpicycle(
      this.activeBody,
      worldTimeSec,
      this.centerX,
      this.centerY,
      this._targetScratch
    );
    this.targetX = targetPos.x;
    this.targetY = targetPos.y;
    this.targetAngleRad = targetPos.angleRad;
    this.targetRadius = targetPos.radius;
    this.isTargetRetrograde = Boolean(targetPos.isRetrograde);

    const metrics = computeAlignmentMetrics(
      player,
      targetPos,
      this.rule,
      this.isAligned,
      this._metricsScratch
    );
    this.angleDiffRad = metrics.angleDiffRad;
    this.angleErrorDeg = metrics.angleErrorDeg;
    this.radialErrorPx = metrics.radialErrorPx;
    this.isAngleAligned = metrics.isAngleAligned;
    this.isRadialAligned = metrics.isRadialAligned;
    this.isAligned = metrics.isAligned;

    // Holding lock (Space/click) fills progress; retrograde boost accelerates lock when active
    if (this.isAligned && player.isLocking) {
      const retroBoost =
        this.isTargetRetrograde && mechanics && mechanics.retrogradeLockBoost
          ? mechanics.retrogradeLockBoost
          : 1.0;
      this.lockProgress = Math.min(1, this.lockProgress + (dtSec * retroBoost) / this.rule.holdDurationSec);
    } else if (this.lockProgress > 0) {
      const decayFactor = this.isAligned ? 0.25 : 1.0;
      this.lockProgress = Math.max(0, this.lockProgress - dtSec * this.rule.decayRate * decayFactor);
    }

    if (this.lockProgress >= 1) {
      this.lockedIds.add(this.activeTargetId);
      this.lockProgress = 0;
      this.isAligned = false;
      this.justLockedTarget = true;

      if (this.targetIndex + 1 < this.rule.targets.length) {
        this.targetIndex += 1;
        this.activeTargetId = this.rule.targets[this.targetIndex];
        this.activeBody = getBodyById(this.activeTargetId);
        const nextPos = getBodyPosition(this.activeBody, worldTimeSec, this.centerX, this.centerY);
        this.targetX = nextPos.x;
        this.targetY = nextPos.y;
        this.targetAngleRad = nextPos.angleRad;
        this.targetRadius = nextPos.radius;
      } else {
        this.completed = true;
      }
    }
  }
}
