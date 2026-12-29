export class Renderer {
  constructor(config) {
    this.config = config;
    this.width = config.canvas.logicalWidth;
    this.height = config.canvas.logicalHeight;
    this.palette = config.palette;

    // Precomputed static geometry to avoid per-frame allocations
    this._cx = this.width * 0.5;
    this._cy = this.height * 0.5;
    this._radii = [90, 170, 250, 320];
  }

  render(ctx, state) {
    const cx = this._cx;
    const cy = this._cy;

    ctx.fillStyle = this.palette.background;
    ctx.fillRect(0, 0, this.width, this.height);

    ctx.save();
    // Calibration rings
    ctx.strokeStyle = this.palette.gridLine;
    ctx.lineWidth = 1;
    for (let i = 0; i < this._radii.length; i += 1) {
      ctx.beginPath();
      ctx.arc(cx, cy, this._radii[i], 0, Math.PI * 2);
      ctx.stroke();
    }

    // Crosshair axes
    ctx.strokeStyle = this.palette.axisLine;
    ctx.beginPath();
    ctx.moveTo(cx - 350, cy);
    ctx.lineTo(cx + 350, cy);
    ctx.moveTo(cx, cy - 330);
    ctx.lineTo(cx, cy + 330);
    ctx.stroke();

    // Liveness orbital marker driven by simulation time when playing, gentle idle otherwise
    const time = state.phase === "playing" ? state.simTimeSec : state.elapsedSec * 0.35;
    const angle = time * 0.8;
    const markerX = cx + Math.cos(angle) * 170;
    const markerY = cy + Math.sin(angle) * 170;

    ctx.fillStyle = this.palette.brass;
    ctx.beginPath();
    ctx.arc(markerX, markerY, 5, 0, Math.PI * 2);
    ctx.fill();

    // Subtle pointer reticle reflecting active input mapping
    ctx.strokeStyle = state.pointerDown ? this.palette.brass : "rgba(212, 175, 100, 0.45)";
    ctx.lineWidth = state.pointerDown ? 2 : 1;
    ctx.beginPath();
    ctx.arc(state.pointerX, state.pointerY, state.pointerDown ? 12 : 8, 0, Math.PI * 2);
    ctx.stroke();

    // Center engine readout
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = this.palette.textPrimary;
    ctx.font = '600 28px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(this.config.title, cx, cy - 16);

    ctx.fillStyle = this.palette.textMuted;
    ctx.font = '14px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`State: ${state.phase.toUpperCase()}  |  FPS: ${state.fps}`, cx, cy + 18);

    // Compact corner diagnostic (phase 04 verification aid)
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.font = '12px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(
      `t=${state.simTimeSec.toFixed(2)}s  frames=${state.frameCount}  restarts=${state.restartCount}  keys: P/Esc pause · R restart`,
      16,
      14
    );
    ctx.restore();
  }
}
