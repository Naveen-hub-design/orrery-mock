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

    // 7. Orbiting planet sprites
    for (let i = 0; i < this._bodies.length; i += 1) {
      const body = this._bodies[i];
      const angle = body.startAngleRad + animTime * body.speedRadPerSec;
      const bx = cx + Math.cos(angle) * body.orbitRadius;
      const by = cy + Math.sin(angle) * body.orbitRadius;
      const sprite = this.assets ? this.assets.getImage(body.spriteId) : null;

      if (!drawSpriteCentered(ctx, sprite, bx, by, body.diameter, body.diameter, 0)) {
        drawFallbackBody(ctx, bx, by, body.diameter, body.fallbackColor);
      }
    }

    // 8. Sighting reticle (active during gameplay)
    if (state.phase === "playing") {
      const rx = player ? player.x : state.pointerX;
      const ry = player ? player.y : state.pointerY;
      const isLocking = player ? player.isLocking : state.pointerDown;
      const isFine = player ? player.isFineMode : false;
      const reticleRadius = isLocking ? 18 : (isFine ? 11 : 14);

      ctx.strokeStyle = isLocking ? this.palette.gold : "rgba(212, 175, 100, 0.72)";
      ctx.lineWidth = isLocking ? 2.2 : 1.4;
      ctx.beginPath();
      ctx.arc(rx, ry, reticleRadius, 0, Math.PI * 2);
      ctx.stroke();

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
