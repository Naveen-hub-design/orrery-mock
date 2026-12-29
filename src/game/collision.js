import { PLAYER_CONFIG, normalizeAngle, shortestAngleDelta } from "./player.js";
import { isPointInShoal } from "./shoals.js";
import { isPlayerOnTile } from "./tiles.js";

export const HAZARD_TYPES = Object.freeze({
  NONE: "none",
  SHOAL: "shoal",
  GAP: "gap",
  BOUNDARY: "boundary"
});

export function sweptShoalHit(prevAngle, prevRadius, curAngle, curRadius, sightRadius, shoal) {
  if (isPointInShoal(curAngle, curRadius, sightRadius, shoal)) {
    return true;
  }
  // Midpoint sample prevents fast pointer flicks from tunneling across a shoal arc
  const midAngle = normalizeAngle(prevAngle + shortestAngleDelta(prevAngle, curAngle) * 0.5);
  const midRadius = (prevRadius + curRadius) * 0.5;
  return isPointInShoal(midAngle, midRadius, sightRadius, shoal);
}

export function sweptTileHit(prevAngle, prevRadius, curAngle, curRadius, tile) {
  if (isPlayerOnTile(curAngle, curRadius, tile)) {
    return true;
  }
  const midAngle = normalizeAngle(prevAngle + shortestAngleDelta(prevAngle, curAngle) * 0.5);
  const midRadius = (prevRadius + curRadius) * 0.5;
  return isPlayerOnTile(midAngle, midRadius, tile);
}

export function enforcePlayerBoundaries(player, minR = PLAYER_CONFIG.minRadius, maxR = PLAYER_CONFIG.maxRadius) {
  let clamped = false;
  if (player.radius <= minR) {
    player.radius = minR;
    if (player.radialVelocity < 0) player.radialVelocity = 0;
    clamped = true;
  } else if (player.radius >= maxR) {
    player.radius = maxR;
    if (player.radialVelocity > 0) player.radialVelocity = 0;
    clamped = true;
  }

  player.angleRad = normalizeAngle(player.angleRad);
  if (typeof player._syncCartesian === "function") {
    player._syncCartesian();
  }
  return clamped;
}

export class CollisionSystem {
  constructor() {
    this.prevAngleRad = PLAYER_CONFIG.startAngleRad;
    this.prevRadius = PLAYER_CONFIG.startRadius;
    this.hasPrev = false;

    this.lastHazard = HAZARD_TYPES.NONE;
    this.isBoundaryHit = false;
    this.isShoalHit = false;
    this.isGapHit = false;
    this.hitFlash = 0;
    this.totalHits = 0;
    this.hasFailed = false;
    this._hitCooldownSec = 0;
  }

  reset(player = null) {
    this.prevAngleRad = player ? player.angleRad : PLAYER_CONFIG.startAngleRad;
    this.prevRadius = player ? player.radius : PLAYER_CONFIG.startRadius;
    this.hasPrev = Boolean(player);
    this.lastHazard = HAZARD_TYPES.NONE;
    this.isBoundaryHit = false;
    this.isShoalHit = false;
    this.isGapHit = false;
    this.hitFlash = 0;
    this.totalHits = 0;
    this.hasFailed = false;
    this._hitCooldownSec = 0;
  }

  resolve(dtSec, player, shoals, tiles, alignment) {
    if (!player || dtSec <= 0) return;

    if (!this.hasPrev) {
      this.prevAngleRad = player.angleRad;
      this.prevRadius = player.radius;
      this.hasPrev = true;
    }

    // 1. Enforce hard instrument boundaries (no clipping, zero velocity into wall)
    this.isBoundaryHit = enforcePlayerBoundaries(player);

    // 2. Swept shoal collision check (catches fast pointer/key sweeps)
    let shoalSwept = false;
    if (shoals && shoals.activeCount > 0) {
      for (let i = 0; i < shoals.activeCount; i += 1) {
        if (
          sweptShoalHit(
            this.prevAngleRad,
            this.prevRadius,
            player.angleRad,
            player.radius,
            player.sightRadius,
            shoals.items[i]
          )
        ) {
          shoalSwept = true;
          shoals.items[i].hit = true;
        }
      }
    }
    this.isShoalHit = Boolean((shoals && shoals.isColliding) || shoalSwept);

    // 3. Tile / removed-gap collision check (swept-safe)
    let gapSwept = false;
    if (tiles && tiles.activeCount > 0) {
      for (let i = 0; i < tiles.activeCount; i += 1) {
        const t = tiles.tiles[i];
        if (
          t.state === "removed" &&
          sweptTileHit(this.prevAngleRad, this.prevRadius, player.angleRad, player.radius, t)
        ) {
          gapSwept = true;
        }
      }
    }
    this.isGapHit = Boolean((tiles && tiles.isOverGap) || gapSwept);

    // 4. Unified hazard state, hit counter & smooth visual flash decay
    if (this._hitCooldownSec > 0) {
      this._hitCooldownSec = Math.max(0, this._hitCooldownSec - dtSec);
    }

    if (this.isShoalHit || this.isGapHit) {
      this.lastHazard = this.isGapHit ? HAZARD_TYPES.GAP : HAZARD_TYPES.SHOAL;
      this.hitFlash = Math.min(1, this.hitFlash + dtSec * 4.5);
      if (this._hitCooldownSec <= 0) {
        this.totalHits += 1;
        this._hitCooldownSec = 0.25;
      }
    } else {
      this.lastHazard = this.isBoundaryHit ? HAZARD_TYPES.BOUNDARY : HAZARD_TYPES.NONE;
      this.hitFlash = Math.max(0, this.hitFlash - dtSec * 3.2);
    }

    // 5. Unified failure check
    this.hasFailed = Boolean(
      (shoals && shoals.depleted) || (alignment && alignment.timedOut)
    );

    // Store frame position for next swept check
    this.prevAngleRad = player.angleRad;
    this.prevRadius = player.radius;
  }
}
