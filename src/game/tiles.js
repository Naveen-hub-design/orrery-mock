import { normalizeAngle, shortestAngleDelta } from "./player.js";

export const TILE_STATES = Object.freeze({
  INTACT: "intact",
  WARNING: "warning",
  CRACKING: "cracking",
  COLLAPSING: "collapsing",
  REMOVED: "removed"
});

export const TILE_TIMING = Object.freeze({
  CRACK_START_SEC: 1.0,
  COLLAPSE_SEC: 2.0,
  REMOVE_ANIM_SEC: 0.45
});

const DEG_TO_RAD = Math.PI / 180;
const GAP_DRAIN_PER_SEC = 0.5;

export const TILE_LEVEL_CONFIGS = Object.freeze({
  1: Object.freeze([
    Object.freeze({ id: "t1_a", innerRadius: 84, outerRadius: 112, centerAngleDeg: 135, arcSpanDeg: 32 }),
    Object.freeze({ id: "t1_b", innerRadius: 138, outerRadius: 168, centerAngleDeg: 315, arcSpanDeg: 30 })
  ]),
  2: Object.freeze([
    Object.freeze({ id: "t2_a", innerRadius: 86, outerRadius: 114, centerAngleDeg: 45, arcSpanDeg: 28 }),
    Object.freeze({ id: "t2_b", innerRadius: 138, outerRadius: 168, centerAngleDeg: 195, arcSpanDeg: 32 }),
    Object.freeze({ id: "t2_c", innerRadius: 198, outerRadius: 230, centerAngleDeg: 310, arcSpanDeg: 28 })
  ]),
  3: Object.freeze([
    Object.freeze({ id: "t3_a", innerRadius: 86, outerRadius: 114, centerAngleDeg: 20, arcSpanDeg: 28 }),
    Object.freeze({ id: "t3_b", innerRadius: 138, outerRadius: 168, centerAngleDeg: 120, arcSpanDeg: 30 }),
    Object.freeze({ id: "t3_c", innerRadius: 198, outerRadius: 232, centerAngleDeg: 225, arcSpanDeg: 32 }),
    Object.freeze({ id: "t3_d", innerRadius: 262, outerRadius: 292, centerAngleDeg: 320, arcSpanDeg: 28 })
  ]),
  4: Object.freeze([
    Object.freeze({ id: "t4_a", innerRadius: 86, outerRadius: 114, centerAngleDeg: 0, arcSpanDeg: 26 }),
    Object.freeze({ id: "t4_b", innerRadius: 138, outerRadius: 168, centerAngleDeg: 85, arcSpanDeg: 28 }),
    Object.freeze({ id: "t4_c", innerRadius: 198, outerRadius: 232, centerAngleDeg: 170, arcSpanDeg: 30 }),
    Object.freeze({ id: "t4_d", innerRadius: 260, outerRadius: 292, centerAngleDeg: 255, arcSpanDeg: 30 }),
    Object.freeze({ id: "t4_e", innerRadius: 198, outerRadius: 232, centerAngleDeg: 330, arcSpanDeg: 26 })
  ]),
  5: Object.freeze([
    Object.freeze({ id: "t5_a", innerRadius: 84, outerRadius: 112, centerAngleDeg: 30, arcSpanDeg: 26 }),
    Object.freeze({ id: "t5_b", innerRadius: 84, outerRadius: 112, centerAngleDeg: 210, arcSpanDeg: 26 }),
    Object.freeze({ id: "t5_c", innerRadius: 136, outerRadius: 168, centerAngleDeg: 120, arcSpanDeg: 28 }),
    Object.freeze({ id: "t5_d", innerRadius: 196, outerRadius: 232, centerAngleDeg: 60, arcSpanDeg: 28 }),
    Object.freeze({ id: "t5_e", innerRadius: 196, outerRadius: 232, centerAngleDeg: 270, arcSpanDeg: 30 }),
    Object.freeze({ id: "t5_f", innerRadius: 260, outerRadius: 294, centerAngleDeg: 335, arcSpanDeg: 28 })
  ])
});

export function getTileDefs(levelId) {
  return TILE_LEVEL_CONFIGS[levelId] || TILE_LEVEL_CONFIGS[1];
}

export function isPlayerOnTile(playerAngleRad, playerRadius, tile) {
  if (!tile) return false;
  if (playerRadius < tile.innerRadius || playerRadius > tile.outerRadius) {
    return false;
  }
  const delta = Math.abs(shortestAngleDelta(playerAngleRad, tile.angleRad));
  return delta <= tile.halfArcRad;
}

export class UnstableTileSystem {
  constructor() {
    this.levelId = 1;
    this.tiles = [];
    this.activeCount = 0;
    this.isOnWarningTile = false;
    this.isOverGap = false;
    this.collapsedCount = 0;
    this.reset(1);
  }

  reset(levelId = this.levelId) {
    this.levelId = levelId;
    const defs = getTileDefs(levelId);
    this.activeCount = defs.length;
    this.isOnWarningTile = false;
    this.isOverGap = false;
    this.collapsedCount = 0;

    for (let i = 0; i < defs.length; i += 1) {
      const def = defs[i];
      if (!this.tiles[i]) {
        this.tiles[i] = {
          id: "",
          innerRadius: 0,
          outerRadius: 0,
          midRadius: 0,
          angleRad: 0,
          halfArcRad: 0,
          state: TILE_STATES.INTACT,
          elapsedSec: 0,
          collapseProgress: 0,
          triggered: false,
          contact: false
        };
      }
      const tile = this.tiles[i];
      tile.id = def.id;
      tile.innerRadius = def.innerRadius;
      tile.outerRadius = def.outerRadius;
      tile.midRadius = (def.innerRadius + def.outerRadius) * 0.5;
      tile.angleRad = normalizeAngle(def.centerAngleDeg * DEG_TO_RAD);
      tile.halfArcRad = def.arcSpanDeg * 0.5 * DEG_TO_RAD;
      tile.state = TILE_STATES.INTACT;
      tile.elapsedSec = 0;
      tile.collapseProgress = 0;
      tile.triggered = false;
      tile.contact = false;
    }
  }

  update(dtSec, player = null, shoals = null, alignment = null) {
    this.isOnWarningTile = false;
    this.isOverGap = false;
    if (dtSec <= 0) return;

    for (let i = 0; i < this.activeCount; i += 1) {
      const tile = this.tiles[i];
      const onTile = player ? isPlayerOnTile(player.angleRad, player.radius, tile) : false;
      tile.contact = onTile;

      // Start the exact 2.0s collapse timer only on the first contact
      if (onTile && !tile.triggered && tile.state === TILE_STATES.INTACT) {
        tile.triggered = true;
        tile.state = TILE_STATES.WARNING;
        tile.elapsedSec = 0;
      }

      if (tile.triggered && tile.state !== TILE_STATES.REMOVED) {
        tile.elapsedSec += dtSec;

        if (tile.elapsedSec < TILE_TIMING.CRACK_START_SEC) {
          tile.state = TILE_STATES.WARNING;
        } else if (tile.elapsedSec < TILE_TIMING.COLLAPSE_SEC) {
          tile.state = TILE_STATES.CRACKING;
        } else {
          const animElapsed = tile.elapsedSec - TILE_TIMING.COLLAPSE_SEC;
          tile.collapseProgress = Math.min(1, animElapsed / TILE_TIMING.REMOVE_ANIM_SEC);
          if (animElapsed >= TILE_TIMING.REMOVE_ANIM_SEC) {
            if (tile.state !== TILE_STATES.REMOVED) {
              tile.state = TILE_STATES.REMOVED;
              this.collapsedCount += 1;
            }
          } else {
            tile.state = TILE_STATES.COLLAPSING;
          }
        }
      }

      if (onTile) {
        if (tile.state === TILE_STATES.WARNING || tile.state === TILE_STATES.CRACKING) {
          this.isOnWarningTile = true;
        } else if (tile.state === TILE_STATES.REMOVED) {
          this.isOverGap = true;
        }
      }
    }

    if (this.isOverGap) {
      if (shoals && !shoals.depleted) {
        shoals.integrity = Math.max(0, shoals.integrity - GAP_DRAIN_PER_SEC * dtSec);
        if (shoals.integrity <= 0) {
          shoals.depleted = true;
        }
      }
      if (alignment && alignment.lockProgress > 0) {
        alignment.lockProgress = Math.max(0, alignment.lockProgress - dtSec * 0.9);
      }
    }
  }
}
