import { GAME_STATES } from "../core/state.js";
import { LEVEL_METADATA, getLevelMeta } from "../levels/metadata.js";
import { getLevelConfig } from "../levels/index.js";

export function formatClock(seconds) {
  const safe = Math.max(0, Number(seconds) || 0);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const tenths = Math.floor((safe - Math.floor(safe)) * 10);
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}.${tenths}`;
}

export class UIManager {
  constructor({ game, rootDocument = document }) {
    this.game = game;
    this.doc = rootDocument;
    this._bindings = [];
    this._controlsOpen = false;

    // Dirty-checked HUD cache to avoid unnecessary DOM writes
    this._lastHudLevel = "";
    this._lastHudAzimuth = "";
    this._lastHudHull = "";
    this._lastHudTime = "";

    this.elements = {
      hud: this.doc.getElementById("hud"),
      hudLevel: this.doc.getElementById("hud-level"),
      hudAzimuth: this.doc.getElementById("hud-azimuth"),
      hudHull: this.doc.getElementById("hud-hull"),
      hudTime: this.doc.getElementById("hud-time"),
      menu: this.doc.getElementById("screen-menu"),
      levels: this.doc.getElementById("screen-levels"),
      levelGrid: this.doc.getElementById("level-grid"),
      controls: this.doc.getElementById("screen-controls"),
      paused: this.doc.getElementById("screen-paused"),
      pausedLabel: this.doc.getElementById("paused-level-label"),
      complete: this.doc.getElementById("screen-complete"),
      completeSummary: this.doc.getElementById("complete-summary"),
      btnNextLevel: this.doc.getElementById("btn-next-level"),
      gameover: this.doc.getElementById("screen-gameover"),
      gameoverSummary: this.doc.getElementById("gameover-summary")
    };

    this._levelCards = [];
    this._buildLevelCards();
    this._bindButtons();

    this._unsubscribe = this.game.stateMachine.subscribe((next) => {
      this._controlsOpen = false;
      this.syncScreens(next);
    });

    this.syncScreens(this.game.stateMachine.current);
  }

  _on(element, eventName, handler) {
    if (!element) return;
    element.addEventListener(eventName, handler);
    this._bindings.push({ element, eventName, handler });
  }

  _buildLevelCards() {
    const grid = this.elements.levelGrid;
    if (!grid) return;

    grid.innerHTML = "";
    this._levelCards = [];

    for (const lvl of LEVEL_METADATA) {
      const card = this.doc.createElement("button");
      card.type = "button";
      card.className = "level-card";
      card.setAttribute("role", "listitem");
      card.dataset.levelId = String(lvl.id);

      const cfg = getLevelConfig(lvl.id);
      const numeral = this.doc.createElement("span");
      numeral.className = "level-numeral";
      numeral.textContent = lvl.numeral;
      if (cfg.theme && cfg.theme.accentColor && numeral.style) {
        numeral.style.color = cfg.theme.accentColor;
      }

      const name = this.doc.createElement("span");
      name.className = "level-name";
      name.textContent = lvl.name;

      const subtitle = this.doc.createElement("span");
      subtitle.className = "level-subtitle";
      subtitle.textContent = cfg.objectiveText || lvl.subtitle;

      card.appendChild(numeral);
      card.appendChild(name);
      card.appendChild(subtitle);
      grid.appendChild(card);

      this._on(card, "click", () => {
        if (this.game.progression && !this.game.progression.isUnlocked(lvl.id)) {
          return;
        }
        this.game.startLevel(lvl.id);
      });
      this._levelCards.push(card);
    }
  }

  _bindButtons() {
    const byId = (id) => this.doc.getElementById(id);

    // Main Menu
    this._on(byId("btn-play"), "click", () => {
      this.game.startLevel(this.game.state.activeLevelId || 1);
    });
    this._on(byId("btn-levels"), "click", () => {
      this.game.setState(GAME_STATES.LEVEL_SELECT);
    });
    this._on(byId("btn-controls"), "click", () => {
      this.setControlsVisible(true);
    });

    // Level Select
    this._on(byId("btn-levels-back"), "click", () => {
      this.game.setState(GAME_STATES.MENU);
    });

    // Controls modal
    this._on(byId("btn-controls-close"), "click", () => {
      this.setControlsVisible(false);
    });

    // HUD buttons
    const muteBtn = byId("btn-hud-mute");
    this._on(muteBtn, "click", () => {
      if (!this.game.audio) return;
      const muted = this.game.audio.toggleMute();
      muteBtn.textContent = muted ? "Sound Off" : "Sound On";
    });
    this._on(byId("btn-hud-pause"), "click", () => {
      if (this.game.stateMachine.current === GAME_STATES.PLAYING) {
        this.game.setState(GAME_STATES.PAUSED);
      }
    });
    this._on(byId("btn-hud-restart"), "click", () => {
      this.game.restart();
    });

    // Pause screen
    this._on(byId("btn-resume"), "click", () => {
      if (this.game.stateMachine.current === GAME_STATES.PAUSED) {
        this.game.setState(GAME_STATES.PLAYING);
      }
    });
    this._on(byId("btn-pause-restart"), "click", () => {
      this.game.restart();
    });
    this._on(byId("btn-pause-levels"), "click", () => {
      this.game.setState(GAME_STATES.LEVEL_SELECT);
    });
    this._on(byId("btn-pause-menu"), "click", () => {
      this.game.setState(GAME_STATES.MENU);
    });

    // Complete screen
    this._on(byId("btn-next-level"), "click", () => {
      this.game.nextLevel();
    });
    this._on(byId("btn-complete-replay"), "click", () => {
      this.game.restart();
    });
    this._on(byId("btn-complete-levels"), "click", () => {
      this.game.setState(GAME_STATES.LEVEL_SELECT);
    });
    this._on(byId("btn-complete-menu"), "click", () => {
      this.game.setState(GAME_STATES.MENU);
    });

    // Game Over screen
    this._on(byId("btn-retry"), "click", () => {
      this.game.restart();
    });
    this._on(byId("btn-gameover-levels"), "click", () => {
      this.game.setState(GAME_STATES.LEVEL_SELECT);
    });
    this._on(byId("btn-gameover-menu"), "click", () => {
      this.game.setState(GAME_STATES.MENU);
    });
  }

  _setActive(el, active) {
    if (!el) return;
    el.classList.toggle("is-active", Boolean(active));
    el.setAttribute("aria-hidden", active ? "false" : "true");
  }

  setControlsVisible(visible) {
    this._controlsOpen = Boolean(visible);
    this._setActive(this.elements.controls, this._controlsOpen);
  }

  syncScreens(phase) {
    const levelMeta = getLevelMeta(this.game.state.activeLevelId);

    this._setActive(this.elements.menu, phase === GAME_STATES.MENU);
    this._setActive(this.elements.levels, phase === GAME_STATES.LEVEL_SELECT);
    this._setActive(this.elements.controls, this._controlsOpen);
    this._setActive(this.elements.hud, phase === GAME_STATES.PLAYING);
    this._setActive(this.elements.paused, phase === GAME_STATES.PAUSED);
    this._setActive(this.elements.complete, phase === GAME_STATES.LEVEL_COMPLETE);
    this._setActive(this.elements.gameover, phase === GAME_STATES.GAME_OVER);

    if (this.elements.pausedLabel) {
      this.elements.pausedLabel.textContent = `Level ${levelMeta.numeral} · ${levelMeta.name}`;
    }
    if (this.elements.completeSummary) {
      this.elements.completeSummary.textContent =
        `Level ${levelMeta.numeral} (${levelMeta.name}) cleared in ${formatClock(this.game.state.simTimeSec)}`;
    }
    if (this.elements.btnNextLevel) {
      const hasNext = levelMeta.id < LEVEL_METADATA.length;
      this.elements.btnNextLevel.textContent = hasNext ? "Next Level" : "Play Level I";
    }
    if (this.elements.gameoverSummary) {
      this.elements.gameoverSummary.textContent =
        `Level ${levelMeta.numeral} (${levelMeta.name}) · Recalibrate and try again.`;
    }

    for (const card of this._levelCards) {
      const id = Number(card.dataset.levelId);
      const isSelected = id === levelMeta.id;
      const isUnlocked = this.game.progression ? this.game.progression.isUnlocked(id) : true;
      const isCleared = this.game.progression ? this.game.progression.isCompleted(id) : false;
      card.classList.toggle("is-selected", isSelected);
      card.classList.toggle("is-locked", !isUnlocked);
      card.classList.toggle("is-cleared", isCleared);
      card.disabled = !isUnlocked;
    }

    this.updateHud(this.game.state);
  }

  updateHud(state) {
    const levelMeta = getLevelMeta(state.activeLevelId);
    let levelText = `${levelMeta.numeral} · ${levelMeta.name}`;
    if (state.alignment && state.alignment.rule && state.alignment.rule.targets.length > 0) {
      const targetName = state.alignment.activeTargetId.toUpperCase();
      const retroTag = state.alignment.isTargetRetrograde ? " ↺" : "";
      const step = Math.min(state.alignment.targetIndex + 1, state.alignment.rule.targets.length);
      const total = state.alignment.rule.targets.length;
      levelText = `${levelMeta.numeral} · ${targetName}${retroTag} (${step}/${total})`;
    }
    if (this.elements.hudLevel && levelText !== this._lastHudLevel) {
      this._lastHudLevel = levelText;
      this.elements.hudLevel.textContent = levelText;
    }

    const angleRad = state.player
      ? state.player.angleRad
      : Math.atan2(
          state.pointerY - this.game.config.canvas.logicalHeight * 0.5,
          state.pointerX - this.game.config.canvas.logicalWidth * 0.5
        );
    const deg = ((angleRad * 180) / Math.PI + 360) % 360;
    const azimuthText = `${deg.toFixed(1).padStart(5, "0")}°`;
    if (this.elements.hudAzimuth && azimuthText !== this._lastHudAzimuth) {
      this._lastHudAzimuth = azimuthText;
      this.elements.hudAzimuth.textContent = azimuthText;
    }

    const hullPct = state.shoals ? Math.round(state.shoals.integrity * 100) : 100;
    const hullText = `Hull ${hullPct}%`;
    if (this.elements.hudHull && hullText !== this._lastHudHull) {
      this._lastHudHull = hullText;
      this.elements.hudHull.textContent = hullText;
    }

    const hasLimit = Boolean(state.alignment && state.alignment.rule && state.alignment.rule.timeLimitSec > 0);
    const timeText = hasLimit
      ? `-${formatClock(state.alignment.remainingSec)}`
      : formatClock(state.simTimeSec);
    if (this.elements.hudTime && timeText !== this._lastHudTime) {
      this._lastHudTime = timeText;
      this.elements.hudTime.textContent = timeText;
    }
  }

  destroy() {
    if (this._unsubscribe) {
      this._unsubscribe();
      this._unsubscribe = null;
    }
    for (const { element, eventName, handler } of this._bindings) {
      element.removeEventListener(eventName, handler);
    }
    this._bindings.length = 0;
  }
}
