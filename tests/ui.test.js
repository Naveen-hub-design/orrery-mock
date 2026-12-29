import test from "node:test";
import assert from "node:assert/strict";

import { APP_CONFIG } from "../src/config.js";
import { GAME_STATES, GameStateMachine } from "../src/core/state.js";
import { LEVEL_METADATA, getLevelMeta } from "../src/levels/metadata.js";
import { UIManager, formatClock } from "../src/ui/ui.js";
import { Game } from "../src/core/game.js";

function createFakeElement(tag = "div", id = "") {
  const classes = new Set();
  const attrs = new Map();
  const listeners = new Map();
  const children = [];
  return {
    tagName: tag.toUpperCase(),
    id,
    textContent: "",
    innerHTML: "",
    type: "",
    dataset: {},
    children,
    className: "",
    classList: {
      add: (c) => classes.add(c),
      remove: (c) => classes.delete(c),
      contains: (c) => classes.has(c),
      toggle: (c, force) => {
        const next = force === undefined ? !classes.has(c) : Boolean(force);
        if (next) classes.add(c);
        else classes.delete(c);
        return next;
      }
    },
    setAttribute: (k, v) => attrs.set(k, v),
    getAttribute: (k) => attrs.get(k),
    appendChild: (child) => {
      children.push(child);
      return child;
    },
    addEventListener: (type, fn) => {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(fn);
    },
    removeEventListener: (type, fn) => listeners.get(type)?.delete(fn),
    click: () => {
      for (const fn of listeners.get("click") || []) fn();
    },
    listenerCount: (type) => listeners.get(type)?.size || 0
  };
}

function createFakeDocument() {
  const byId = new Map();
  const ids = [
    "hud",
    "hud-level",
    "hud-azimuth",
    "hud-time",
    "btn-hud-restart",
    "btn-hud-pause",
    "screen-menu",
    "btn-play",
    "btn-levels",
    "btn-controls",
    "screen-levels",
    "level-grid",
    "btn-levels-back",
    "screen-controls",
    "btn-controls-close",
    "screen-paused",
    "paused-level-label",
    "btn-resume",
    "btn-pause-restart",
    "btn-pause-levels",
    "btn-pause-menu",
    "screen-complete",
    "complete-summary",
    "btn-next-level",
    "btn-complete-replay",
    "btn-complete-levels",
    "btn-complete-menu",
    "screen-gameover",
    "gameover-summary",
    "btn-retry",
    "btn-gameover-levels",
    "btn-gameover-menu"
  ];
  for (const id of ids) {
    byId.set(id, createFakeElement("div", id));
  }
  return {
    hidden: false,
    getElementById: (id) => byId.get(id) || null,
    createElement: (tag) => createFakeElement(tag),
    addEventListener() {},
    removeEventListener() {}
  };
}

function createFakeWindow() {
  return {
    requestAnimationFrame: () => 1,
    cancelAnimationFrame: () => {}
  };
}

test("formatClock formats seconds cleanly", () => {
  assert.equal(formatClock(0), "00:00.0");
  assert.equal(formatClock(65.49), "01:05.4");
  assert.equal(formatClock(-3), "00:00.0");
});

test("LEVEL_METADATA contains exactly 5 levels and getLevelMeta falls back safely", () => {
  assert.equal(LEVEL_METADATA.length, 5);
  assert.equal(getLevelMeta(3).numeral, "III");
  assert.equal(getLevelMeta(999).id, 1);
});

test("UIManager wires all screens, level selection, navigation, HUD updates, and cleanup", () => {
  const doc = createFakeDocument();
  const win = createFakeWindow();
  const sm = new GameStateMachine(GAME_STATES.LOADING);
  const game = new Game({
    config: APP_CONFIG,
    canvasController: { ctx: {}, contextLost: false, destroy() {} },
    renderer: { render() {} },
    assets: { dispose() {} },
    errorReporter: { report() {} },
    stateMachine: sm,
    targetWindow: win,
    targetDocument: doc
  });

  const ui = new UIManager({ game, rootDocument: doc });
  game.start();

  // Starts on Main Menu
  assert.equal(doc.getElementById("screen-menu").classList.contains("is-active"), true);
  assert.equal(doc.getElementById("hud").classList.contains("is-active"), false);

  // Open Controls modal & close it
  doc.getElementById("btn-controls").click();
  assert.equal(doc.getElementById("screen-controls").classList.contains("is-active"), true);
  doc.getElementById("btn-controls-close").click();
  assert.equal(doc.getElementById("screen-controls").classList.contains("is-active"), false);

  // Menu -> Level Select (5 cards)
  doc.getElementById("btn-levels").click();
  assert.equal(sm.current, GAME_STATES.LEVEL_SELECT);
  assert.equal(doc.getElementById("screen-levels").classList.contains("is-active"), true);
  const cards = doc.getElementById("level-grid").children;
  assert.equal(cards.length, 5);

  // Locked level III cannot be entered before unlocking
  cards[2].click();
  assert.equal(sm.current, GAME_STATES.LEVEL_SELECT);

  // Unlock up to Level III and select it -> Playing + HUD active
  game.progression.recordCompletion(1, 5.0);
  game.progression.recordCompletion(2, 6.0);
  ui.syncScreens(GAME_STATES.LEVEL_SELECT);
  cards[2].click();
  assert.equal(sm.current, GAME_STATES.PLAYING);
  assert.equal(game.state.activeLevelId, 3);
  assert.equal(doc.getElementById("hud").classList.contains("is-active"), true);
  assert.match(doc.getElementById("hud-level").textContent, /III/);

  // HUD azimuth & time updates
  game.state.pointerX = 640;
  game.state.pointerY = 100;
  game.state.simTimeSec = 12.3;
  ui.updateHud(game.state);
  assert.equal(doc.getElementById("hud-azimuth").textContent, "270.0°");
  assert.equal(doc.getElementById("hud-time").textContent, "00:12.3");

  // Playing -> Paused -> Resume
  doc.getElementById("btn-hud-pause").click();
  assert.equal(sm.current, GAME_STATES.PAUSED);
  assert.equal(doc.getElementById("screen-paused").classList.contains("is-active"), true);
  doc.getElementById("btn-resume").click();
  assert.equal(sm.current, GAME_STATES.PLAYING);

  // Complete -> Next Level advances III -> IV
  game.setState(GAME_STATES.LEVEL_COMPLETE);
  assert.equal(doc.getElementById("screen-complete").classList.contains("is-active"), true);
  doc.getElementById("btn-next-level").click();
  assert.equal(sm.current, GAME_STATES.PLAYING);
  assert.equal(game.state.activeLevelId, 4);

  // Game Over -> Retry -> Main Menu
  game.setState(GAME_STATES.GAME_OVER);
  assert.equal(doc.getElementById("screen-gameover").classList.contains("is-active"), true);
  doc.getElementById("btn-retry").click();
  assert.equal(sm.current, GAME_STATES.PLAYING);
  doc.getElementById("btn-hud-pause").click();
  doc.getElementById("btn-pause-menu").click();
  assert.equal(sm.current, GAME_STATES.MENU);

  // Cleanup removes listeners
  ui.destroy();
  assert.equal(doc.getElementById("btn-play").listenerCount("click"), 0);
  game.destroy();
});
