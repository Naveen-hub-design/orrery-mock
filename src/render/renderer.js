export class Renderer {
  constructor(config) {
    this.config = config;
    this.width = config.canvas.logicalWidth;
    this.height = config.canvas.logicalHeight;
    this.palette = config.palette;
  }

  render(ctx, state) {
    const cx = this.width / 2;
    const cy = this.height / 2;

    // Background clear
    ctx.fillStyle = this.palette.background;
    ctx.fillRect(0, 0, this.width, this.height);

    // Subtle calibration rings (foundation readiness check only)
    ctx.save();
    ctx.strokeStyle = this.palette.gridLine;
    ctx.lineWidth = 1;
    const radii = [90, 170, 250, 320];
    for (const r of radii) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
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

    // Subtle rotating indicator verifying the animation loop is alive
    const angle = state.elapsedSec * 0.45;
    const markerX = cx + Math.cos(angle) * 170;
    const markerY = cy + Math.sin(angle) * 170;
    ctx.fillStyle = this.palette.brass;
    ctx.beginPath();
    ctx.arc(markerX, markerY, 4, 0, Math.PI * 2);
    ctx.fill();

    // Foundation status readout
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = this.palette.textPrimary;
    ctx.font = '600 28px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(this.config.title, cx, cy - 14);

    ctx.fillStyle = this.palette.textMuted;
    ctx.font = '14px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`${this.config.phase} — Canvas & Loop Ready`, cx, cy + 20);
    ctx.restore();
  }
}
