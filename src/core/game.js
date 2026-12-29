import { GAME_STATES, GameStateMachine } from "./state.js";
import { LEVEL_METADATA } from "../levels/metadata.js";
import { getLevelConfig } from "../levels/index.js";
import { SextantPlayer } from "../game/player.js";
import { AlignmentSystem } from "../game/alignment.js";
import { ShoalSystem } from "../game/shoals.js";
import { UnstableTileSystem } from "../game/tiles.js";
import { CollisionSystem } from "../game/collision.js";
import { ProgressionTracker } from "./progression.js";
import { AudioSystem } from "./audio.js";

export class Game {
  constructor({
    config,
    canvasController,
    renderer,
    assets,
    input = null,
    errorReporter,
    stateMachine = new GameStateMachine(GAME_STATES.LOADING),
    targetWindow = window,
    targetDocument = document
  }) {
    this.config = config;
    this.canvasController = canvasController;
    this.renderer = renderer;
    this.assets = assets;
    this.input = input;
    this.errorReporter = errorReporter;
    this.stateMachine = stateMachine;
    this.targetWindow = targetWindow;
    this.targetDocument = targetDocument;
    this.onHudUpdate = null;

    this.player = new SextantPlayer(
      config.canvas.logicalWidth * 0.5,
      config.canvas.logicalHeight * 0.5
    );
    this.alignment = new AlignmentSystem(
      config.canvas.logicalWidth * 0.5,
      config.canvas.logicalHeight * 0.5
    );
    this.shoals = new ShoalSystem();
    this.tiles = new UnstableTileSystem();
    this.collision = new CollisionSystem();
    this.progression = new ProgressionTracker(LEVEL_METADATA.length);
    this.audio = new AudioSystem();

    // Pre-allocated state object updated in place (zero per-frame allocations)
    this.state = {
      phase: this.stateMachine.current,
      activeLevelId: 1,
      levelConfig: getLevelConfig(1),
      elapsedSec: 0,
      simTimeSec: 0,
      worldTimeSec: 0,
      frameCount: 0,
      fps: 0,
      visibilityPaused: false,
      pointerX: config.canvas.logicalWidth * 0.5,
      pointerY: config.canvas.logicalHeight * 0.5,
      pointerDown: false,
      player: this.player,
      alignment: this.alignment,
      shoals: this.shoals,
      tiles: this.tiles,
      collision: this.collision,
      progression: this.progression,
      restartCount: 0
    };

    this._activeMechanics = this.state.levelConfig.mechanics || null;
    this._orbitTempo = (this._activeMechanics && this._activeMechanics.orbitTempo) || 1.0;

    this._rafId = null;
    this._running = false;
    this._destroyed = false;
    this._lastTimestampMs = 0;
    this._accumulatorSec = 0;
    this._fpsWindowSec = 0;
    this._fpsFrames = 0;

    this._frame = (ts) => this._tick(ts);
    this._onVisibilityChange = () => this._handleVisibilityChange();
    this._unsubscribeState = this.stateMachine.subscribe((next) => {
      this.state.phase = next;
    });

    if (this.targetDocument && typeof this.targetDocument.addEventListener === "function") {
      this.targetDocument.addEventListener("visibilitychange", this._onVisibilityChange);
    }
  }

  _handleVisibilityChange() {
    if (!this.targetDocument) return;
    if (this.targetDocument.hidden) {
      this.state.visibilityPaused = true;
      this._lastTimestampMs = 0;
      this._accumulatorSec = 0;
      if (this.input) {
        this.input.resetAll();
      }
    } else {
      this.state.visibilityPaused = false;
      this._lastTimestampMs = 0;
      this._accumulatorSec = 0;
    }
  }

  selectLevel(levelId) {
    const clamped = Math.max(1, Math.min(LEVEL_METADATA.length, Number(levelId) || 1));
    this.state.activeLevelId = clamped;
    return clamped;
  }

  startLevel(levelId = this.state.activeLevelId) {
    this.selectLevel(levelId);
    this.restart();
  }

  nextLevel() {
    const nextId = this.state.activeLevelId < LEVEL_METADATA.length
      ? this.state.activeLevelId + 1
      : 1;
    this.startLevel(nextId);
  }

  start() {
    if (this._destroyed || this._running) return;
    this._running = true;
    this._lastTimestampMs = 0;
    this._accumulatorSec = 0;

    if (this.stateMachine.current === GAME_STATES.LOADING) {
      this.stateMachine.transition(GAME_STATES.MENU);
    }

    this._rafId = this.targetWindow.requestAnimationFrame(this._frame);
  }

  stop() {
    this._running = false;
    if (this._rafId !== null) {
      this.targetWindow.cancelAnimationFrame(this._rafId);
      this._rafId = null;
    }
  }

  setState(nextState, payload = null) {
    return this.stateMachine.transition(nextState, payload);
  }

  restart() {
    if (this._destroyed) return;
    this.stop();

    this.state.elapsedSec = 0;
    this.state.simTimeSec = 0;
    this.state.worldTimeSec = 0;
    this.state.frameCount = 0;
    this.state.fps = 0;
    this.state.visibilityPaused = false;
    this.state.restartCount += 1;

    this._lastTimestampMs = 0;
    this._accumulatorSec = 0;
    this._fpsWindowSec = 0;
    this._fpsFrames = 0;

    if (this.input) {
      this.input.resetAll();
    }
    this.player.reset();
    const levelCfg = getLevelConfig(this.state.activeLevelId);
    this.state.levelConfig = levelCfg;
    this._activeMechanics = levelCfg.mechanics || null;
    this._orbitTempo = (this._activeMechanics && this._activeMechanics.orbitTempo) || 1.0;
    if (levelCfg.playerStart) {
      this.player.angleRad = levelCfg.playerStart.angleRad;
      this.player.radius = levelCfg.playerStart.radius;
      this.player._syncCartesian();
    }
    this.alignment.reset(this.state.activeLevelId);
    this.shoals.reset(this.state.activeLevelId);
    this.tiles.reset(this.state.activeLevelId);
    this.collision.reset(this.player);

    if (this.stateMachine.current !== GAME_STATES.PLAYING) {
      if (this.stateMachine.canTransition(GAME_STATES.PLAYING)) {
        this.stateMachine.transition(GAME_STATES.PLAYING);
      } else if (this.stateMachine.canTransition(GAME_STATES.MENU)) {
        this.stateMachine.transition(GAME_STATES.MENU);
        this.stateMachine.transition(GAME_STATES.PLAYING);
      }
    } else {
      this.stateMachine.transition(GAME_STATES.PLAYING);
    }

    this._running = true;
    this._rafId = this.targetWindow.requestAnimationFrame(this._frame);
  }

  update(dtSec) {
    this.state.elapsedSec += dtSec;

    if (this.input) {
      if (this.input.wasKeyPressed("KeyP") || this.input.wasKeyPressed("Escape")) {
        if (this.stateMachine.current === GAME_STATES.PLAYING) {
          this.stateMachine.transition(GAME_STATES.PAUSED);
        } else if (this.stateMachine.current === GAME_STATES.PAUSED) {
          this.stateMachine.transition(GAME_STATES.PLAYING);
        }
      } else if (this.input.wasKeyPressed("KeyR")) {
        if (
          this.stateMachine.current === GAME_STATES.PLAYING ||
          this.stateMachine.current === GAME_STATES.PAUSED ||
          this.stateMachine.current === GAME_STATES.GAME_OVER ||
          this.stateMachine.current === GAME_STATES.LEVEL_COMPLETE
        ) {
          this.restart();
          return;
        }
      }

      this.state.pointerX = this.input.pointer.x;
      this.state.pointerY = this.input.pointer.y;
      this.state.pointerDown = this.input.pointer.isDown;
    }

    if (this.stateMachine.current === GAME_STATES.PLAYING) {
      this.state.simTimeSec += dtSec;
      this.state.worldTimeSec += dtSec * this._orbitTempo;
      if (this.input) {
        this.player.update(dtSec, this.input);
      }
      this.alignment.update(
        dtSec,
        this.state.simTimeSec,
        this.player,
        this._activeMechanics,
        this.state.worldTimeSec
      );
      this.shoals.update(dtSec, this.state.worldTimeSec, this.player, this.alignment);
      this.tiles.update(dtSec, this.player, this.shoals, this.alignment);
      this.collision.resolve(dtSec, this.player, this.shoals, this.tiles, this.alignment);
      if (this.alignment.justLockedTarget && !this.alignment.completed) {
        this.audio.playTargetLocked();
      }
      if (this.collision.isShoalHit || this.collision.isGapHit) {
        this.audio.playHazardHit();
      }
      if (this.alignment.completed) {
        this.audio.playLevelComplete();
        this.progression.recordCompletion(this.state.activeLevelId, this.state.simTimeSec);
        this.stateMachine.transition(GAME_STATES.LEVEL_COMPLETE);
      } else if (this.collision.hasFailed) {
        this.audio.playGameOver();
        this.stateMachine.transition(GAME_STATES.GAME_OVER);
      }
    }
  }

  render() {
    if (this.canvasController.contextLost) return;
    this.renderer.render(this.canvasController.ctx, this.state);
  }

  _tick(timestampMs) {
    if (!this._running || this._destroyed) return;

    try {
      if (this.state.visibilityPaused) {
        this._rafId = this.targetWindow.requestAnimationFrame(this._frame);
        return;
      }

      if (this._lastTimestampMs === 0) {
        this._lastTimestampMs = timestampMs;
      }

      const rawDt = Math.max(0, (timestampMs - this._lastTimestampMs) / 1000);
      this._lastTimestampMs = timestampMs;
      const clampedDt = Math.min(rawDt, this.config.loop.maxFrameDeltaSec);
      this._accumulatorSec += clampedDt;

      this._fpsWindowSec += rawDt;
      this._fpsFrames += 1;
      if (this._fpsWindowSec >= 0.5) {
        this.state.fps = Math.round(this._fpsFrames / this._fpsWindowSec);
        this._fpsWindowSec = 0;
        this._fpsFrames = 0;
      }

      const step = this.config.loop.fixedDeltaSec;
      let steps = 0;
      const maxSteps = 5;
      while (this._accumulatorSec >= step && steps < maxSteps) {
        this.update(step);
        if (!this._running || this._destroyed) return;
        this._accumulatorSec -= step;
        steps += 1;
      }

      this.render();
      if (typeof this.onHudUpdate === "function" && this.stateMachine.current === GAME_STATES.PLAYING) {
        this.onHudUpdate(this.state);
      }
      this.state.frameCount += 1;

      if (this.input) {
        this.input.endFrame();
      }

      this._rafId = this.targetWindow.requestAnimationFrame(this._frame);
    } catch (error) {
      this.stop();
      this.errorReporter.report("game-loop", error, { fatal: true });
    }
  }

  destroy() {
    if (this._destroyed) return;
    this._destroyed = true;
    this.stop();

    if (this.targetDocument && typeof this.targetDocument.removeEventListener === "function") {
      this.targetDocument.removeEventListener("visibilitychange", this._onVisibilityChange);
    }
    if (this._unsubscribeState) {
      this._unsubscribeState();
      this._unsubscribeState = null;
    }
    if (this.input) {
      this.input.destroy();
    }
    if (this.assets && typeof this.assets.dispose === "function") {
      this.assets.dispose();
    }
    if (this.audio && typeof this.audio.destroy === "function") {
      this.audio.destroy();
    }
    this.canvasController.destroy();
  }
}
