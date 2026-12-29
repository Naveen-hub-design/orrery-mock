import {
  drawSpriteCentered,
  drawFallbackBody,
  drawSextantIndexArm
} from "./sprites.js";
import {
  EPICYCLE_BODIES,
  createEpicycleStateBuffer,
  computeEpicycles
} from "../game/epicycles.js";

export class Renderer {
  constructor(config, assets = null) {
    this.config = config;
    this.assets = assets;
    this.width = config.canvas.logicalWidth;
    this.height = config.canvas.logicalHeight;
    this.palette = config.palette;

    // Precomputed static layout constants & reusable kinematic buffer (zero per-frame allocations)
    this._cx = this.width * 0.5;
    this._cy = this.height * 0.5;
    this._ringDiameter = 640;
    this._sunDiameter = 98;
    this._armRadius = 304;
    this._bodies = EPICYCLE_BODIES;
    this._epicycleBuffer = createEpicycleStateBuffer();
  }

  render(ctx, state) {
    const cx = this._cx;
    const cy = this._cy;
    const animTime = state.phase === "playing" ? state.simTimeSec : state.elapsedSec * 0.25;

    ctx.imageSmoothingEnabled = true;

    // 1. Background starfield sprite (or solid fallback)
    const bg = this.assets ? this.assets.getImage("starfield") : null;
    if (bg) {
      ctx.drawImage(bg, 0, 0, this.width, this.height);
    } else {
      ctx.fillStyle = this.palette.background;
      ctx.fillRect(0, 0, this.width, this.height);
    }

    ctx.save();

    // 2. Concentric orbital tracks
    ctx.strokeStyle = this.palette.gridLine;
    ctx.lineWidth = 1;
    for (let i = 0; i < this._bodies.length; i += 1) {
      ctx.beginPath();
      ctx.arc(cx, cy, this._bodies[i].orbitRadius, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 2b. Unstable floor sector tiles (warning -> cracking -> collapsing -> removed)
    const tiles = state.tiles;
    if (tiles && tiles.activeCount > 0) {
      ctx.save();
      for (let i = 0; i < tiles.activeCount; i += 1) {
        const t = tiles.tiles[i];
        const a0 = t.angleRad - t.halfArcRad;
        const a1 = t.angleRad + t.halfArcRad;

        if (t.state === "removed") {
          // Open abyss gap outline
          ctx.strokeStyle = t.contact
            ? "rgba(224, 93, 93, 0.85)"
            : "rgba(9, 13, 24, 0.85)";
          ctx.lineWidth = t.contact ? 2 : 1.2;
          ctx.beginPath();
          ctx.arc(cx, cy, t.outerRadius, a0, a1);
          ctx.arc(cx, cy, t.innerRadius, a1, a0, true);
          ctx.closePath();
          ctx.fillStyle = "rgba(2, 4, 8, 0.62)";
          ctx.fill();
          ctx.stroke();
          continue;
        }

        const isWarning = t.state === "warning";
        const isCracking = t.state === "cracking";
        const isCollapsing = t.state === "collapsing";
        const jitter = isCracking ? Math.sin(animTime * 46 + i * 3) * 1.4 : (isWarning ? Math.sin(animTime * 24 + i) * 0.6 : 0);
        const shrink = isCollapsing ? t.collapseProgress : 0;
        const rIn = t.innerRadius + shrink * 10 + jitter;
        const rOut = t.outerRadius - shrink * 10 + jitter;
        if (rOut <= rIn) continue;

        ctx.globalAlpha = isCollapsing ? Math.max(0, 1 - t.collapseProgress) : 1;
        ctx.beginPath();
        ctx.arc(cx, cy, rOut, a0, a1);
        ctx.arc(cx, cy, rIn, a1, a0, true);
        ctx.closePath();

        if (isCracking || isCollapsing) {
          ctx.fillStyle = "rgba(182, 82, 54, 0.48)";
          ctx.strokeStyle = "rgba(240, 148, 102, 0.88)";
          ctx.lineWidth = 1.8;
        } else if (isWarning) {
          ctx.fillStyle = "rgba(212, 162, 74, 0.32)";
          ctx.strokeStyle = "rgba(240, 210, 139, 0.82)";
          ctx.lineWidth = 1.6;
        } else {
          ctx.fillStyle = "rgba(44, 58, 82, 0.36)";
          ctx.strokeStyle = "rgba(212, 175, 100, 0.34)";
          ctx.lineWidth = 1;
        }
        ctx.fill();
        ctx.stroke();

        // Branching crack lines during cracking / collapsing
        if (isCracking || isCollapsing) {
          const midA = t.angleRad;
          ctx.strokeStyle = "rgba(255, 224, 186, 0.82)";
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(midA) * rIn, cy + Math.sin(midA) * rIn);
          ctx.lineTo(cx + Math.cos(midA + 0.04) * t.midRadius, cy + Math.sin(midA + 0.04) * t.midRadius);
          ctx.lineTo(cx + Math.cos(midA - 0.03) * rOut, cy + Math.sin(midA - 0.03) * rOut);
          ctx.moveTo(cx + Math.cos(midA + 0.04) * t.midRadius, cy + Math.sin(midA + 0.04) * t.midRadius);
          ctx.lineTo(cx + Math.cos(midA + t.halfArcRad * 0.55) * (rOut - 4), cy + Math.sin(midA + t.halfArcRad * 0.55) * (rOut - 4));
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    // 3. Calibrated brass sextant ring sprite (slow rotation)
    const ringSprite = this.assets ? this.assets.getImage("sextant_ring") : null;
    if (ringSprite) {
      drawSpriteCentered(
        ctx,
        ringSprite,
        cx,
        cy,
        this._ringDiameter,
        this._ringDiameter,
        animTime * 0.03
      );
    }

    // 4. Subtle celestial crosshair axes
    ctx.strokeStyle = this.palette.axisLine;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx - 320, cy);
    ctx.lineTo(cx + 320, cy);
    ctx.moveTo(cx, cy - 320);
    ctx.lineTo(cx, cy + 320);
    ctx.stroke();

    // 4b. Moving sea shoal obstacle arcs
    const shoals = state.shoals;
    if (shoals && shoals.activeCount > 0) {
      ctx.save();
      ctx.lineCap = "round";
      for (let i = 0; i < shoals.activeCount; i += 1) {
        const s = shoals.items[i];
        const a0 = s.angleRad - s.halfArcRad;
        const a1 = s.angleRad + s.halfArcRad;

        // Outer sea-foam rim
        ctx.strokeStyle = s.hit
          ? "rgba(224, 93, 93, 0.85)"
          : "rgba(156, 217, 242, 0.36)";
        ctx.lineWidth = s.thickness + 3;
        ctx.beginPath();
        ctx.arc(cx, cy, s.radius, a0, a1);
        ctx.stroke();

        // Inner shoal reef body
        ctx.strokeStyle = s.hit
          ? "rgba(176, 56, 56, 0.72)"
          : "rgba(38, 72, 98, 0.62)";
        ctx.lineWidth = s.thickness - 2;
        ctx.beginPath();
        ctx.arc(cx, cy, s.radius, a0, a1);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 5. Sextant index arm driven by player state
    const player = state.player;
    const armAngle = player ? player.angleRad : Math.atan2(state.pointerY - cy, state.pointerX - cx);
    drawSextantIndexArm(
      ctx,
      cx,
      cy,
      armAngle,
      this._armRadius,
      this.palette.brass,
      this.palette.gold
    );

    // 6. Central Sun sprite
    const sunSprite = this.assets ? this.assets.getImage("sun") : null;
    if (!drawSpriteCentered(ctx, sunSprite, cx, cy, this._sunDiameter, this._sunDiameter, 0)) {
      drawFallbackBody(ctx, cx, cy, 56, this.palette.gold);
    }

    // 7. Compute synchronized epicycle positions & draw deferent/epicycle brass arms + planets
    computeEpicycles(animTime, cx, cy, this._epicycleBuffer);
    const alignment = state.alignment;

    for (let i = 0; i < this._bodies.length; i += 1) {
      const body = this._bodies[i];
      const kin = this._epicycleBuffer[i];
      const sprite = this.assets ? this.assets.getImage(body.spriteId) : null;

      // Deferent strut (Sun center -> epicycle pivot; shifts subtle violet when retrograde)
      ctx.strokeStyle = kin.isRetrograde
        ? "rgba(180, 148, 232, 0.44)"
        : "rgba(212, 175, 100, 0.2)";
      ctx.lineWidth = kin.isRetrograde ? 1.4 : 1;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(kin.pivotX, kin.pivotY);
      ctx.stroke();

      // Epicycle guide circle centered at deferent pivot
      ctx.strokeStyle = kin.isRetrograde
        ? "rgba(180, 148, 232, 0.52)"
        : "rgba(212, 175, 100, 0.26)";
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.arc(kin.pivotX, kin.pivotY, kin.epicycleRadius, 0, Math.PI * 2);
      ctx.stroke();

      // Epicycle arm (pivot -> planet)
      ctx.strokeStyle = kin.isRetrograde
        ? "rgba(212, 184, 255, 0.85)"
        : "rgba(240, 210, 139, 0.62)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(kin.pivotX, kin.pivotY);
      ctx.lineTo(kin.x, kin.y);
      ctx.stroke();

      // Brass pivot pin (turns soft violet during retrograde reversal)
      ctx.fillStyle = kin.isRetrograde ? "#c6a7f5" : this.palette.brass;
      ctx.beginPath();
      ctx.arc(kin.pivotX, kin.pivotY, kin.isRetrograde ? 3.2 : 2.5, 0, Math.PI * 2);
      ctx.fill();

      if (state.phase === "playing" && alignment) {
        if (alignment.activeTargetId === body.id && !alignment.completed) {
          ctx.strokeStyle = alignment.isAligned ? this.palette.gold : "rgba(212, 175, 100, 0.55)";
          ctx.lineWidth = alignment.isAligned ? 2.2 : 1.3;
          ctx.beginPath();
          ctx.arc(kin.x, kin.y, body.diameter * 0.5 + 10 + Math.sin(animTime * 4) * 2, 0, Math.PI * 2);
          ctx.stroke();
        } else if (alignment.lockedIds.has(body.id)) {
          ctx.strokeStyle = "rgba(125, 211, 168, 0.78)";
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(kin.x, kin.y, body.diameter * 0.5 + 7, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      if (!drawSpriteCentered(ctx, sprite, kin.x, kin.y, body.diameter, body.diameter, 0)) {
        drawFallbackBody(ctx, kin.x, kin.y, body.diameter, body.fallbackColor);
      }
    }

    // 7b. Subtle angular alignment arc between player arm and active target
    if (state.phase === "playing" && player && alignment && !alignment.completed) {
      const diff = alignment.angleDiffRad;
      ctx.strokeStyle = alignment.isAligned ? this.palette.gold : "rgba(152, 164, 184, 0.38)";
      ctx.lineWidth = alignment.isAligned ? 2 : 1.2;
      ctx.beginPath();
      ctx.arc(
        cx,
        cy,
        alignment.targetRadius,
        player.angleRad,
        player.angleRad + diff,
        diff < 0
      );
      ctx.stroke();
    }

    // 8. Sighting reticle (active during gameplay)
    if (state.phase === "playing") {
      const rx = player ? player.x : state.pointerX;
      const ry = player ? player.y : state.pointerY;
      const isLocking = player ? player.isLocking : state.pointerDown;
      const isFine = player ? player.isFineMode : false;
      const isAligned = alignment ? alignment.isAligned : false;
      const progress = alignment ? alignment.lockProgress : 0;
      const reticleRadius = isLocking ? 18 : (isFine ? 11 : 14);

      ctx.strokeStyle = isAligned ? this.palette.gold : (isLocking ? "#f0d28b" : "rgba(212, 175, 100, 0.72)");
      ctx.lineWidth = isAligned || isLocking ? 2.2 : 1.4;
      ctx.beginPath();
      ctx.arc(rx, ry, reticleRadius, 0, Math.PI * 2);
      ctx.stroke();

      // Lock progress ring around reticle
      if (progress > 0) {
        ctx.strokeStyle = "#7dd3a8";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(
          rx,
          ry,
          reticleRadius + 6,
          -Math.PI * 0.5,
          -Math.PI * 0.5 + progress * Math.PI * 2
        );
        ctx.stroke();
      }

      // Fine-crosshair ticks inside reticle
      ctx.beginPath();
      ctx.moveTo(rx - 5, ry);
      ctx.lineTo(rx + 5, ry);
      ctx.moveTo(rx, ry - 5);
      ctx.lineTo(rx, ry + 5);
      ctx.stroke();

      // Subtle crimson border flash when colliding with shoals or removed tile gaps
      if (state.collision && state.collision.hitFlash > 0.01) {
        ctx.strokeStyle = `rgba(224, 93, 93, ${(state.collision.hitFlash * 0.55).toFixed(3)})`;
        ctx.lineWidth = 8;
        ctx.strokeRect(4, 4, this.width - 8, this.height - 8);
      }
    }

    ctx.restore();
  }
}
