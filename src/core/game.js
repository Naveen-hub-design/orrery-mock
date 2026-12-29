export class Game {
  constructor({ config, canvasController, renderer, assets, errorReporter }) {
    this.config = config;
    this.canvasController = canvasController;
    this.renderer = renderer;
    this.assets = assets;
    this.errorReporter = errorReporter;

    this.state = {
      status: "initialized",
      elapsedSec: 0,
      frameCount: 0
    };

    this._rafId = null;
    this._running = false;
    this._lastTimestampMs = 0;
    this._accumulatorSec = 0;
    this._frame = (ts) => this._tick(ts);
  }

  start() {
    if (this._running) return;
    this._running = true;
    this._lastTimestampMs = 0;
    this._accumulatorSec = 0;
    this.state.status = "running";
    this._rafId = window.requestAnimationFrame(this._frame);
  }

  stop() {
    this._running = false;
    if (this._rafId !== null) {
      window.cancelAnimationFrame(this._rafId);
      this._rafId = null;
    }
    this.state.status = "stopped";
  }

  update(dtSec) {
    this.state.elapsedSec += dtSec;
  }

  render() {
    if (this.canvasController.contextLost) return;
    this.renderer.render(this.canvasController.ctx, this.state);
  }

  _tick(timestampMs) {
    if (!this._running) return;

    try {
      if (this._lastTimestampMs === 0) {
        this._lastTimestampMs = timestampMs;
      }

      const rawDt = Math.max(0, (timestampMs - this._lastTimestampMs) / 1000);
      this._lastTimestampMs = timestampMs;
      const clampedDt = Math.min(rawDt, this.config.loop.maxFrameDeltaSec);
      this._accumulatorSec += clampedDt;

      const step = this.config.loop.fixedDeltaSec;
      while (this._accumulatorSec >= step) {
        this.update(step);
        this._accumulatorSec -= step;
      }

      this.render();
      this.state.frameCount += 1;
      this._rafId = window.requestAnimationFrame(this._frame);
    } catch (error) {
      this.stop();
      this.errorReporter.report("game-loop", error, { fatal: true });
    }
  }

  destroy() {
    this.stop();
    this.canvasController.destroy();
  }
}
