import { ORRERY_BODIES } from "../render/sprites.js";
import { normalizeAngle } from "./player.js";

export const EPICYCLE_PARAMS = Object.freeze({
  mercury: Object.freeze({
    epicycleRadius: 14,
    epicycleSpeed: 1.85,
    epicycleStartRad: 0.3,
    retroAmp: 0,
    retroFreq: 0
  }),
  venus: Object.freeze({
    epicycleRadius: 18,
    epicycleSpeed: -1.25,
    epicycleStartRad: 1.6,
    retroAmp: 0.62,
    retroFreq: 0.55
  }),
  earth: Object.freeze({
    epicycleRadius: 22,
    epicycleSpeed: 0.95,
    epicycleStartRad: 2.9,
    retroAmp: 0.52,
    retroFreq: 0.45
  }),
  mars: Object.freeze({
    epicycleRadius: 16,
    epicycleSpeed: -0.78,
    epicycleStartRad: 0.9,
    retroAmp: 0.46,
    retroFreq: 0.38
  })
});

export const EPICYCLE_BODIES = Object.freeze(
  ORRERY_BODIES.map((body) => {
    const extra = EPICYCLE_PARAMS[body.id] || {
      epicycleRadius: 0,
      epicycleSpeed: 0,
      epicycleStartRad: 0,
      retroAmp: 0,
      retroFreq: 0
    };
    return Object.freeze({
      ...body,
      deferentRadius: body.orbitRadius,
      deferentSpeed: body.speedRadPerSec,
      epicycleRadius: extra.epicycleRadius,
      epicycleSpeed: extra.epicycleSpeed,
      epicycleStartRad: extra.epicycleStartRad,
      retroAmp: extra.retroAmp,
      retroFreq: extra.retroFreq
    });
  })
);

const EPICYCLE_BY_ID = new Map(EPICYCLE_BODIES.map((b) => [b.id, b]));

export function getEpicycleBodyById(bodyId) {
  return EPICYCLE_BY_ID.get(bodyId) || EPICYCLE_BODIES[0];
}

export function computeDeferentKinematics(body, simTimeSec) {
  const safeTime = Number.isFinite(simTimeSec) ? simTimeSec : 0;
  const amp = body.retroAmp || 0;
  const freq = body.retroFreq || 0;

  // Closed-form integral of: omega(t) = baseSpeed + amp * sin(freq * t)
  // Zero discontinuity at t = 0 and strictly deterministic for any t.
  let offsetRad = 0;
  let angularVelocity = body.speedRadPerSec;
  if (amp > 0 && freq > 0) {
    offsetRad = (amp / freq) * (1 - Math.cos(freq * safeTime));
    angularVelocity = body.speedRadPerSec + amp * Math.sin(freq * safeTime);
  }

  return {
    angleRad: normalizeAngle(body.startAngleRad + safeTime * body.speedRadPerSec + offsetRad),
    angularVelocity,
    isRetrograde: angularVelocity < -1e-4
  };
}

export function computeBodyEpicycle(body, simTimeSec, centerX, centerY, target = null) {
  const safeTime = Number.isFinite(simTimeSec) ? simTimeSec : 0;
  const amp = body.retroAmp || 0;
  const freq = body.retroFreq || 0;

  // Inline closed-form deferent calculation to avoid per-frame object allocations
  let offsetRad = 0;
  let angularVelocity = body.speedRadPerSec;
  if (amp > 0 && freq > 0) {
    offsetRad = (amp / freq) * (1 - Math.cos(freq * safeTime));
    angularVelocity = body.speedRadPerSec + amp * Math.sin(freq * safeTime);
  }
  const deferentAngle = normalizeAngle(body.startAngleRad + safeTime * body.speedRadPerSec + offsetRad);
  const isRetrograde = angularVelocity < -1e-4;

  const epiRadius = body.epicycleRadius || 0;
  const epiSpeed = body.epicycleSpeed || 0;
  const epiStart = body.epicycleStartRad || 0;
  const epiAngle = normalizeAngle(epiStart + safeTime * epiSpeed);

  const pivotX = centerX + Math.cos(deferentAngle) * body.orbitRadius;
  const pivotY = centerY + Math.sin(deferentAngle) * body.orbitRadius;
  const x = pivotX + Math.cos(epiAngle) * epiRadius;
  const y = pivotY + Math.sin(epiAngle) * epiRadius;

  const dx = x - centerX;
  const dy = y - centerY;
  const radius = Math.hypot(dx, dy);
  const angleRad = normalizeAngle(Math.atan2(dy, dx));

  const out = target || {
    id: body.id,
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

  out.id = body.id;
  out.deferentAngle = deferentAngle;
  out.angularVelocity = angularVelocity;
  out.isRetrograde = isRetrograde;
  out.epiAngle = epiAngle;
  out.pivotX = pivotX;
  out.pivotY = pivotY;
  out.x = x;
  out.y = y;
  out.angleRad = angleRad;
  out.radius = radius;
  out.epicycleRadius = epiRadius;
  return out;
}

export function createEpicycleStateBuffer() {
  return EPICYCLE_BODIES.map((body) => ({
    id: body.id,
    deferentAngle: 0,
    angularVelocity: body.speedRadPerSec,
    isRetrograde: false,
    epiAngle: 0,
    pivotX: 0,
    pivotY: 0,
    x: 0,
    y: 0,
    angleRad: 0,
    radius: 0,
    epicycleRadius: body.epicycleRadius
  }));
}

export function computeEpicycles(simTimeSec, centerX, centerY, buffer) {
  for (let i = 0; i < EPICYCLE_BODIES.length; i += 1) {
    computeBodyEpicycle(EPICYCLE_BODIES[i], simTimeSec, centerX, centerY, buffer[i]);
  }
  return buffer;
}
