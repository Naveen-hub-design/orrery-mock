import test from "node:test";
import assert from "node:assert/strict";

import {
  PLAYER_CONFIG,
  SextantPlayer,
  normalizeAngle,
  shortestAngleDelta
} from "../src/game/player.js";

function createMockInput() {
  const down = new Set();
  const pressed = new Set();
  return {
    pointer: {
      x: 640,
      y: 360,
      dx: 0,
      dy: 0,
      isInside: false,
      isDown: false,
      justPressed: false,
      wheelDeltaY: 0
    },
    setKey(code, isDown, justPressed = false) {
      if (isDown) down.add(code);
      else down.delete(code);
      if (justPressed) pressed.add(code);
    },
    isKeyDown: (code) => down.has(code),
    wasKeyPressed: (code) => pressed.has(code),
    endFrame() {
      pressed.clear();
      this.pointer.dx = 0;
      this.pointer.dy = 0;
      this.pointer.justPressed = false;
      this.pointer.wheelDeltaY = 0;
    }
  };
}

test("normalizeAngle and shortestAngleDelta wrap cleanly across 0 and 2pi", () => {
  assert.ok(Math.abs(normalizeAngle(-Math.PI * 0.5) - Math.PI * 1.5) < 1e-9);
  assert.ok(Math.abs(shortestAngleDelta(0.1, Math.PI * 2 - 0.1) - (-0.2)) < 1e-9);
  assert.ok(Math.abs(shortestAngleDelta(Math.PI * 2 - 0.1, 0.1) - 0.2) < 1e-9);
});

test("keyboard accelerates, caps speed, damps to stop, and supports Shift fine mode", () => {
  const player = new SextantPlayer(640, 360);
  const input = createMockInput();
  const startAngle = player.angleRad;

  input.setKey("ArrowRight", true);
  for (let i = 0; i < 60; i += 1) {
    player.update(1 / 60, input);
  }
  assert.ok(shortestAngleDelta(startAngle, player.angleRad) > 1.0);
  assert.ok(Math.abs(player.angularVelocity) <= PLAYER_CONFIG.maxAngularSpeed + 1e-9);

  // Release key -> damps cleanly toward 0
  input.setKey("ArrowRight", false);
  for (let i = 0; i < 60; i += 1) {
    player.update(1 / 60, input);
  }
  assert.ok(Math.abs(player.angularVelocity) < 0.01);

  // Shift fine mode caps velocity to fineSpeedMultiplier
  input.setKey("ShiftLeft", true);
  input.setKey("KeyD", true);
  for (let i = 0; i < 60; i += 1) {
    player.update(1 / 60, input);
  }
  assert.ok(
    Math.abs(player.angularVelocity) <=
      PLAYER_CONFIG.maxAngularSpeed * PLAYER_CONFIG.fineSpeedMultiplier + 1e-9
  );
});

test("radial movement clamps strictly within minRadius and maxRadius boundaries", () => {
  const player = new SextantPlayer(640, 360);
  const input = createMockInput();

  input.setKey("KeyW", true);
  for (let i = 0; i < 120; i += 1) {
    player.update(1 / 60, input);
  }
  assert.equal(player.radius, PLAYER_CONFIG.maxRadius);

  input.setKey("KeyW", false);
  input.setKey("KeyS", true);
  for (let i = 0; i < 180; i += 1) {
    player.update(1 / 60, input);
  }
  assert.equal(player.radius, PLAYER_CONFIG.minRadius);
});

test("pointer steering takes control when moved without fighting keyboard, and wheel trims radius", () => {
  const player = new SextantPlayer(640, 360);
  const input = createMockInput();

  // Keyboard move sets keyboard mode
  input.setKey("KeyA", true);
  player.update(1 / 60, input);
  assert.equal(player.controlMode, "keyboard");
  input.setKey("KeyA", false);
  input.endFrame();

  // Stationary pointer inside canvas does NOT steal control
  input.pointer.isInside = true;
  input.pointer.x = 840;
  input.pointer.y = 360;
  player.update(1 / 60, input);
  assert.equal(player.controlMode, "keyboard");

  // Moving pointer seamlessly hands control to pointer
  input.pointer.dx = 12;
  input.pointer.dy = 0;
  for (let i = 0; i < 40; i += 1) {
    player.update(1 / 60, input);
    input.endFrame();
  }
  assert.equal(player.controlMode, "pointer");
  assert.ok(Math.abs(shortestAngleDelta(player.angleRad, 0)) < 0.05);

  // Wheel adjusts radial distance inside bounds
  const radiusBefore = player.radius;
  input.pointer.wheelDeltaY = -100;
  player.update(1 / 60, input);
  assert.ok(player.radius > radiusBefore);
  assert.ok(player.radius <= PLAYER_CONFIG.maxRadius);
});

test("reset restores clean initial state and lock trigger responds to Space or click", () => {
  const player = new SextantPlayer(640, 360);
  const input = createMockInput();

  input.setKey("Space", true, true);
  input.setKey("ArrowRight", true);
  player.update(1 / 60, input);
  assert.equal(player.isLocking, true);
  assert.equal(player.lockJustPressed, true);

  player.reset();
  assert.equal(player.angleRad, normalizeAngle(PLAYER_CONFIG.startAngleRad));
  assert.equal(player.radius, PLAYER_CONFIG.startRadius);
  assert.equal(player.angularVelocity, 0);
  assert.equal(player.radialVelocity, 0);
  assert.equal(player.isLocking, false);
  assert.ok(Number.isFinite(player.x) && Number.isFinite(player.y));
});

test("pointer exponential smoothing is frame-rate independent", () => {
  const p60 = new SextantPlayer(640, 360);
  const p120 = new SextantPlayer(640, 360);

  const makeInput = () => {
    const inp = createMockInput();
    inp.pointer.isInside = true;
    inp.pointer.x = 880;
    inp.pointer.y = 360;
    inp.pointer.dx = 10;
    return inp;
  };

  const in60 = makeInput();
  const in120 = makeInput();

  for (let i = 0; i < 30; i += 1) p60.update(1 / 60, in60);
  for (let i = 0; i < 60; i += 1) p120.update(1 / 120, in120);

  assert.ok(Math.abs(shortestAngleDelta(p60.angleRad, p120.angleRad)) < 1e-3);
  assert.ok(Math.abs(p60.radius - p120.radius) < 0.05);
});
