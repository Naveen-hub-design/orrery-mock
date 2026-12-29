import {
  ORRERY_BODIES,
  drawSpriteCentered,
  drawFallbackBody,
  drawSextantIndexArm
} from "./sprites.js";

export class Renderer {
  constructor(config, assets = null) {
    this.config = config;
    this.assets = assets;
    this.width = config.canvas.logicalWidth;
    this.height = config.canvas.logicalHeight;
    this.palette = config.palette;

    // Precomputed static layout constants (zero per-frame allocations)
    this._cx = this.width * 0.5;
    this._cy = this.height * 0.5;
    this._ringDiameter = 640;
    this._sunDiameter = 98;
    this._armRadius = 304;
    this._bodies = ORRERY_BODIES;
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

    // 7. Orbiting planet sprites + alignment beacon / locked markers
    const alignment = state.alignment;
    for (let i = 0; i < this._bodies.length; i += 1) {
      const body = this._bodies[i];
      const angle = body.startAngleRad + animTime * body.speedRadPerSec;
      const bx = cx + Math.cos(angle) * body.orbitRadius;
      const by = cy + Math.sin(angle) * body.orbitRadius;
      const sprite = this.assets ? this.assets.getImage(body.spriteId) : null;

      if (state.phase === "playing" && alignment) {
        if (alignment.activeTargetId === body.id && !alignment.completed) {
          ctx.strokeStyle = alignment.isAligned ? this.palette.gold : "rgba(212, 175, 100, 0.55)";
          ctx.lineWidth = alignment.isAligned ? 2.2 : 1.3;
          ctx.beginPath();
          ctx.arc(bx, by, body.diameter * 0.5 + 10 + Math.sin(animTime * 4) * 2, 0, Math.PI * 2);
          ctx.stroke();
        } else if (alignment.lockedIds.has(body.id)) {
          ctx.strokeStyle = "rgba(125, 211, 168, 0.78)";
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(bx, by, body.diameter * 0.5 + 7, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      if (!drawSpriteCentered(ctx, sprite, bx, by, body.diameter, body.diameter, 0)) {
        drawFallbackBody(ctx, bx, by, body.diameter, body.fallbackColor);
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
    }

    ctx.restore();
  }
}
