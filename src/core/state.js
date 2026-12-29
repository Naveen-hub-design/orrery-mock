export const GAME_STATES = Object.freeze({
  LOADING: "loading",
  MENU: "menu",
  LEVEL_SELECT: "level_select",
  PLAYING: "playing",
  PAUSED: "paused",
  LEVEL_COMPLETE: "level_complete",
  GAME_OVER: "game_over"
});

const ALLOWED_TRANSITIONS = Object.freeze({
  [GAME_STATES.LOADING]: Object.freeze([GAME_STATES.MENU, GAME_STATES.PLAYING]),
  [GAME_STATES.MENU]: Object.freeze([GAME_STATES.LEVEL_SELECT, GAME_STATES.PLAYING]),
  [GAME_STATES.LEVEL_SELECT]: Object.freeze([GAME_STATES.MENU, GAME_STATES.PLAYING]),
  [GAME_STATES.PLAYING]: Object.freeze([
    GAME_STATES.PAUSED,
    GAME_STATES.LEVEL_COMPLETE,
    GAME_STATES.GAME_OVER,
    GAME_STATES.LEVEL_SELECT,
    GAME_STATES.MENU,
    GAME_STATES.PLAYING
  ]),
  [GAME_STATES.PAUSED]: Object.freeze([
    GAME_STATES.PLAYING,
    GAME_STATES.LEVEL_SELECT,
    GAME_STATES.MENU,
    GAME_STATES.GAME_OVER
  ]),
  [GAME_STATES.LEVEL_COMPLETE]: Object.freeze([
    GAME_STATES.PLAYING,
    GAME_STATES.LEVEL_SELECT,
    GAME_STATES.MENU
  ]),
  [GAME_STATES.GAME_OVER]: Object.freeze([
    GAME_STATES.PLAYING,
    GAME_STATES.LEVEL_SELECT,
    GAME_STATES.MENU
  ])
});

export class GameStateMachine {
  constructor(initialState = GAME_STATES.LOADING) {
    if (!ALLOWED_TRANSITIONS[initialState]) {
      throw new Error(`Invalid initial game state: ${initialState}`);
    }
    this._current = initialState;
    this._previous = null;
    this._listeners = new Set();
  }

  get current() {
    return this._current;
  }

  get previous() {
    return this._previous;
  }

  canTransition(nextState) {
    const allowed = ALLOWED_TRANSITIONS[this._current];
    return Array.isArray(allowed) && allowed.includes(nextState);
  }

  transition(nextState, payload = null) {
    if (!this.canTransition(nextState)) {
      throw new Error(`Invalid state transition: ${this._current} -> ${nextState}`);
    }
    const from = this._current;
    this._previous = from;
    this._current = nextState;

    for (const listener of this._listeners) {
      listener(nextState, from, payload);
    }
    return this._current;
  }

  subscribe(listener) {
    if (typeof listener !== "function") {
      throw new Error("State listener must be a function.");
    }
    this._listeners.add(listener);
    return () => {
      this._listeners.delete(listener);
    };
  }

  clearListeners() {
    this._listeners.clear();
  }
}
