export const PLAYER_CONFIG = Object.freeze({
  startAngleRad: -Math.PI * 0.5, // Straight up (270° / North meridian)
  startRadius: 214,              // Earth orbital track
  minRadius: 72,                 // Outside central Sun corona
  maxRadius: 304,                // Inside calibrated brass sextant ring
  sightRadius: 16,               // Collision/alignment hull radius in px

  // Angular dynamics (frame-rate independent)
  angularAccel: 7.5,             // rad/s^2
  maxAngularSpeed: 2.8,          // rad/s
  angularDamping: 10.0,          // 1/s
  fineSpeedMultiplier: 0.35,     // Shift precision factor

  // Radial dynamics
  radialAccel: 620,              // px/s^2
  maxRadialSpeed: 260,           // px/s
  radialDamping: 12.0,           // 1/s

  // Pointer steering responsiveness
  pointerFollowRate: 16.0,       // 1/s exponential smoothing
  wheelRadiusStep: 0.16          // px per wheel deltaY unit
});

export function normalizeAngle(angleRad) {
  const tau = Math.PI * 2;
  let a = angleRad % tau;
  if (a < 0) a += tau;
  return a;
}

export function shortestAngleDelta(fromRad, toRad) {
  let diff = (toRad - fromRad) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export class SextantPlayer {
  constructor(centerX, centerY, config = PLAYER_CONFIG) {
    this.centerX = centerX;
    this.centerY = centerY;
    this.config = config;

    // Pre-allocated public state read by renderer, HUD, and collision systems
    this.angleRad = config.startAngleRad;
    this.radius = config.startRadius;
    this.angularVelocity = 0;
    this.radialVelocity = 0;
    this.x = centerX;
    this.y = centerY;
    this.sightRadius = config.sightRadius;
    this.isFineMode = false;
    this.isLocking = false;
    this.lockJustPressed = false;
    this.controlMode = "keyboard"; // "keyboard" | "pointer"

    this._syncCartesian();
  }

  reset() {
    this.angleRad = this.config.startAngleRad;
    this.radius = this.config.startRadius;
    this.angularVelocity = 0;
    this.radialVelocity = 0;
    this.isFineMode = false;
    this.isLocking = false;
    this.lockJustPressed = false;
    this.controlMode = "keyboard";
    this._syncCartesian();
  }

  _syncCartesian() {
    this.angleRad = normalizeAngle(this.angleRad);
    this.radius = clamp(this.radius, this.config.minRadius, this.config.maxRadius);
    this.x = this.centerX + Math.cos(this.angleRad) * this.radius;
    this.y = this.centerY + Math.sin(this.angleRad) * this.radius;
  }

  update(dtSec, input) {
    if (!input || dtSec <= 0) return;

    const cfg = this.config;
    this.isFineMode = input.isKeyDown("ShiftLeft") || input.isKeyDown("ShiftRight");
    const speedScale = this.isFineMode ? cfg.fineSpeedMultiplier : 1.0;

    // Read directional keyboard input
    const turnLeft = input.isKeyDown("ArrowLeft") || input.isKeyDown("KeyA") ? 1 : 0;
    const turnRight = input.isKeyDown("ArrowRight") || input.isKeyDown("KeyD") ? 1 : 0;
    const moveIn = input.isKeyDown("ArrowDown") || input.isKeyDown("KeyS") ? 1 : 0;
    const moveOut = input.isKeyDown("ArrowUp") || input.isKeyDown("KeyW") ? 1 : 0;

    const turnDir = turnRight - turnLeft;
    const radialDir = moveOut - moveIn;
    const hasKeyMove = turnDir !== 0 || radialDir !== 0;

    const pointerMoved = Math.abs(input.pointer.dx) > 0.01 || Math.abs(input.pointer.dy) > 0.01;
    const hasWheel = Math.abs(input.pointer.wheelDeltaY) > 0;

    // Conflict-free control switching: most recent active device wins
    if (hasKeyMove) {
      this.controlMode = "keyboard";
    } else if (pointerMoved && input.pointer.isInside) {
      this.controlMode = "pointer";
    }

    if (this.controlMode === "pointer" && input.pointer.isInside && !hasKeyMove) {
      const dx = input.pointer.x - this.centerX;
      const dy = input.pointer.y - this.centerY;
      const targetAngle = Math.atan2(dy, dx);
      const targetRadius = clamp(Math.hypot(dx, dy), cfg.minRadius, cfg.maxRadius);

      // Exponential smoothing is strictly frame-rate independent
      const blend = 1 - Math.exp(-cfg.pointerFollowRate * speedScale * dtSec);
      const angleDiff = shortestAngleDelta(this.angleRad, targetAngle);
      this.angleRad += angleDiff * blend;
      this.angularVelocity = dtSec > 0 ? (angleDiff * blend) / dtSec : 0;

      const radiusDiff = targetRadius - this.radius;
      this.radius += radiusDiff * blend;
      this.radialVelocity = dtSec > 0 ? (radiusDiff * blend) / dtSec : 0;
    } else {
      // Angular keyboard dynamics
      if (turnDir !== 0) {
        this.angularVelocity += turnDir * cfg.angularAccel * speedScale * dtSec;
      } else {
        const damp = Math.exp(-cfg.angularDamping * dtSec);
        this.angularVelocity *= damp;
        if (Math.abs(this.angularVelocity) < 0.001) this.angularVelocity = 0;
      }
      const maxAng = cfg.maxAngularSpeed * speedScale;
      this.angularVelocity = clamp(this.angularVelocity, -maxAng, maxAng);
      this.angleRad += this.angularVelocity * dtSec;

      // Radial keyboard dynamics
      if (radialDir !== 0) {
        this.radialVelocity += radialDir * cfg.radialAccel * speedScale * dtSec;
      } else {
        const damp = Math.exp(-cfg.radialDamping * dtSec);
        this.radialVelocity *= damp;
        if (Math.abs(this.radialVelocity) < 0.05) this.radialVelocity = 0;
      }
      const maxRad = cfg.maxRadialSpeed * speedScale;
      this.radialVelocity = clamp(this.radialVelocity, -maxRad, maxRad);
      this.radius += this.radialVelocity * dtSec;
    }

    // Mouse wheel always provides smooth radial trim inside boundaries
    if (hasWheel) {
      this.radius -= input.pointer.wheelDeltaY * cfg.wheelRadiusStep * speedScale;
    }

    // Lock / sighting trigger (Space or pointer down)
    const spaceHeld = input.isKeyDown("Space");
    this.isLocking = spaceHeld || input.pointer.isDown;
    this.lockJustPressed = input.wasKeyPressed("Space") || input.pointer.justPressed;

    this._syncCartesian();
  }
}
