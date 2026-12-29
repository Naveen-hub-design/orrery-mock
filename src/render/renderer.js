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

    // 5. Sextant index arm aimed at current pointer
    const pointerAngle = Math.atan2(state.pointerY - cy, state.pointerX - cx);
    drawSextantIndexArm(
      ctx,
      cx,
      cy,
      pointerAngle,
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

    // 8. Pointer sighting reticle
    ctx.strokeStyle = state.pointerDown ? this.palette.gold : "rgba(212, 175, 100, 0.55)";
    ctx.lineWidth = state.pointerDown ? 2 : 1.2;
    ctx.beginPath();
    ctx.arc(state.pointerX, state.pointerY, state.pointerDown ? 13 : 9, 0, Math.PI * 2);
    ctx.stroke();

    // 9. Typography (instrument title + state/angle readout)
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillStyle = this.palette.textPrimary;
    ctx.font = '600 22px Georgia, "Times New Roman", serif';
    ctx.fillText(this.config.title, 22, 18);

    const deg = ((pointerAngle * 180) / Math.PI + 360) % 360;
    ctx.fillStyle = this.palette.textMuted;
    ctx.font = '12px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(
      `${this.config.phase}  ·  State: ${state.phase.toUpperCase()}  ·  Azimuth: ${deg.toFixed(1)}°  ·  FPS: ${state.fps}`,
      22,
      46
    );

    ctx.restore();
  }
}
