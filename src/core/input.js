const PREVENT_DEFAULT_KEYS = new Set([
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "Space"
]);

export class InputManager {
  constructor({ canvas, logicalWidth, logicalHeight, targetWindow = window } = {}) {
    this.canvas = canvas;
    this.logicalWidth = logicalWidth;
    this.logicalHeight = logicalHeight;
    this.targetWindow = targetWindow;

    // Pre-allocated state containers to avoid per-frame allocations
    this._keysDown = new Set();
    this._keysPressed = new Set();
    this._keysReleased = new Set();

    this.pointer = {
      x: logicalWidth * 0.5,
      y: logicalHeight * 0.5,
      dx: 0,
      dy: 0,
      isInside: false,
      isDown: false,
      justPressed: false,
      justReleased: false,
      button: -1,
      wheelDeltaY: 0
    };

    this._destroyed = false;

    this._onKeyDown = (event) => {
      const code = event.code || event.key;
      if (PREVENT_DEFAULT_KEYS.has(code)) {
        event.preventDefault();
      }
      if (!event.repeat && !this._keysDown.has(code)) {
        this._keysPressed.add(code);
      }
      this._keysDown.add(code);
    };

    this._onKeyUp = (event) => {
      const code = event.code || event.key;
      if (this._keysDown.has(code)) {
        this._keysDown.delete(code);
        this._keysReleased.add(code);
      }
    };

    this._onBlur = () => {
      this.resetAll();
    };

    this._onPointerMove = (event) => {
      this._updatePointerPosition(event);
      this.pointer.isInside = true;
    };

    this._onPointerDown = (event) => {
      this._updatePointerPosition(event);
      this.pointer.isInside = true;
      this.pointer.isDown = true;
      this.pointer.justPressed = true;
      this.pointer.button = typeof event.button === "number" ? event.button : 0;
    };

    this._onPointerUp = (event) => {
      this._updatePointerPosition(event);
      this.pointer.isDown = false;
      this.pointer.justReleased = true;
      this.pointer.button = -1;
    };

    this._onPointerLeave = () => {
      this.pointer.isInside = false;
    };

    this._onWheel = (event) => {
      event.preventDefault();
      this.pointer.wheelDeltaY += event.deltaY || 0;
    };

    this._attach();
  }

  _attach() {
    if (this.targetWindow) {
      this.targetWindow.addEventListener("keydown", this._onKeyDown, { passive: false });
      this.targetWindow.addEventListener("keyup", this._onKeyUp);
      this.targetWindow.addEventListener("blur", this._onBlur);
    }
    if (this.canvas) {
      this.canvas.addEventListener("pointermove", this._onPointerMove);
      this.canvas.addEventListener("pointerdown", this._onPointerDown);
      this.canvas.addEventListener("pointerup", this._onPointerUp);
      this.canvas.addEventListener("pointerleave", this._onPointerLeave);
      this.canvas.addEventListener("pointercancel", this._onPointerUp);
      this.canvas.addEventListener("wheel", this._onWheel, { passive: false });
    }
  }

  _updatePointerPosition(event) {
    const prevX = this.pointer.x;
    const prevY = this.pointer.y;

    if (this.canvas && typeof this.canvas.getBoundingClientRect === "function") {
      const rect = this.canvas.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const nextX = ((event.clientX - rect.left) / rect.width) * this.logicalWidth;
        const nextY = ((event.clientY - rect.top) / rect.height) * this.logicalHeight;
        this.pointer.x = Math.max(0, Math.min(this.logicalWidth, nextX));
        this.pointer.y = Math.max(0, Math.min(this.logicalHeight, nextY));
      }
    } else if (typeof event.clientX === "number" && typeof event.clientY === "number") {
      this.pointer.x = Math.max(0, Math.min(this.logicalWidth, event.clientX));
      this.pointer.y = Math.max(0, Math.min(this.logicalHeight, event.clientY));
    }

    this.pointer.dx += this.pointer.x - prevX;
    this.pointer.dy += this.pointer.y - prevY;
  }

  isKeyDown(code) {
    return this._keysDown.has(code);
  }

  wasKeyPressed(code) {
    return this._keysPressed.has(code);
  }

  wasKeyReleased(code) {
    return this._keysReleased.has(code);
  }

  endFrame() {
    this._keysPressed.clear();
    this._keysReleased.clear();
    this.pointer.dx = 0;
    this.pointer.dy = 0;
    this.pointer.justPressed = false;
    this.pointer.justReleased = false;
    this.pointer.wheelDeltaY = 0;
  }

  resetAll() {
    this._keysDown.clear();
    this._keysPressed.clear();
    this._keysReleased.clear();
    this.pointer.dx = 0;
    this.pointer.dy = 0;
    this.pointer.isDown = false;
    this.pointer.justPressed = false;
    this.pointer.justReleased = false;
    this.pointer.button = -1;
    this.pointer.wheelDeltaY = 0;
  }

  destroy() {
    if (this._destroyed) return;
    this._destroyed = true;

    if (this.targetWindow) {
      this.targetWindow.removeEventListener("keydown", this._onKeyDown);
      this.targetWindow.removeEventListener("keyup", this._onKeyUp);
      this.targetWindow.removeEventListener("blur", this._onBlur);
    }
    if (this.canvas) {
      this.canvas.removeEventListener("pointermove", this._onPointerMove);
      this.canvas.removeEventListener("pointerdown", this._onPointerDown);
      this.canvas.removeEventListener("pointerup", this._onPointerUp);
      this.canvas.removeEventListener("pointerleave", this._onPointerLeave);
      this.canvas.removeEventListener("pointercancel", this._onPointerUp);
      this.canvas.removeEventListener("wheel", this._onWheel);
    }
    this.resetAll();
  }
}
