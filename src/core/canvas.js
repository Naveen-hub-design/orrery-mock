export class CanvasController {
  constructor(canvas, config) {
    if (!canvas) {
      throw new Error("Canvas element (#game-canvas) not found.");
    }

    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) {
      throw new Error("HTML5 2D rendering context is unavailable in this browser.");
    }

    this.canvas = canvas;
    this.ctx = ctx;
    this.logicalWidth = config.logicalWidth;
    this.logicalHeight = config.logicalHeight;
    this.maxDpr = config.maxDevicePixelRatio ?? 2;
    this.paddingPx = config.paddingPx ?? 16;
    this.scale = 1;
    this.dpr = 1;
    this.contextLost = false;

    this._onResize = () => this.resize();
    this._onContextLost = (event) => {
      event.preventDefault();
      this.contextLost = true;
    };
    this._onContextRestored = () => {
      this.contextLost = false;
      this.resize();
    };

    window.addEventListener("resize", this._onResize);
    this.canvas.addEventListener("webglcontextlost", this._onContextLost);
    this.canvas.addEventListener("webglcontextrestored", this._onContextRestored);

    this.resize();
  }

  resize() {
    const viewportW = Math.max(1, window.innerWidth - this.paddingPx * 2);
    const viewportH = Math.max(1, window.innerHeight - this.paddingPx * 2);
    const aspect = this.logicalWidth / this.logicalHeight;

    let cssW = viewportW;
    let cssH = cssW / aspect;
    if (cssH > viewportH) {
      cssH = viewportH;
      cssW = cssH * aspect;
    }

    cssW = Math.max(1, Math.floor(cssW));
    cssH = Math.max(1, Math.floor(cssH));
    this.dpr = Math.min(window.devicePixelRatio || 1, this.maxDpr);

    this.canvas.style.width = `${cssW}px`;
    this.canvas.style.height = `${cssH}px`;

    const pixelW = Math.max(1, Math.round(this.logicalWidth * this.dpr));
    const pixelH = Math.max(1, Math.round(this.logicalHeight * this.dpr));
    if (this.canvas.width !== pixelW || this.canvas.height !== pixelH) {
      this.canvas.width = pixelW;
      this.canvas.height = pixelH;
    }

    this.scale = cssW / this.logicalWidth;
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  destroy() {
    window.removeEventListener("resize", this._onResize);
    this.canvas.removeEventListener("webglcontextlost", this._onContextLost);
    this.canvas.removeEventListener("webglcontextrestored", this._onContextRestored);
  }
}
