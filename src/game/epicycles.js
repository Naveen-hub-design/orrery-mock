import { ORRERY_BODIES } from "../render/sprites.js";
import { normalizeAngle } from "./player.js";

export const EPICYCLE_PARAMS = Object.freeze({
  mercury: Object.freeze({ epicycleRadius: 14, epicycleSpeed: 1.85, epicycleStartRad: 0.3 }),
  venus: Object.freeze({ epicycleRadius: 18, epicycleSpeed: -1.25, epicycleStartRad: 1.6 }),
  earth: Object.freeze({ epicycleRadius: 22, epicycleSpeed: 0.95, epicycleStartRad: 2.9 }),
  mars: Object.freeze({ epicycleRadius: 16, epicycleSpeed: -0.78, epicycleStartRad: 0.9 })
});

export const EPICYCLE_BODIES = Object.freeze(
  ORRERY_BODIES.map((body) => {
    const extra = EPICYCLE_PARAMS[body.id] || {
      epicycleRadius: 0,
      epicycleSpeed: 0,
      epicycleStartRad: 0
    };
    return Object.freeze({
      ...body,
      deferentRadius: body.orbitRadius,
      deferentSpeed: body.speedRadPerSec,
      epicycleRadius: extra.epicycleRadius,
      epicycleSpeed: extra.epicycleSpeed,
      epicycleStartRad: extra.epicycleStartRad
    });
  })
);

export function getEpicycleBodyById(bodyId) {
  return EPICYCLE_BODIES.find((b) => b.id === bodyId) || EPICYCLE_BODIES[0];
}

export function computeBodyEpicycle(body, simTimeSec, centerX, centerY, target = null) {
  const safeTime = Number.isFinite(simTimeSec) ? simTimeSec : 0;
  const deferentAngle = normalizeAngle(body.startAngleRad + safeTime * body.speedRadPerSec);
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
