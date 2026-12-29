function getAudioContextClass() {
  if (typeof globalThis === "undefined") return null;
  return globalThis.AudioContext || globalThis.webkitAudioContext || null;
}

export class AudioSystem {
  constructor({ AudioContextClass = getAudioContextClass() } = {}) {
    this.AudioContextClass = AudioContextClass;
    this.ctx = null;
    this.muted = false;
    this._lastHazardMs = 0;
  }

  unlock() {
    if (this.muted || !this.AudioContextClass) return false;
    if (!this.ctx) {
      try {
        this.ctx = new this.AudioContextClass();
      } catch {
        this.ctx = null;
        return false;
      }
    }
    if (this.ctx.state === "suspended" && typeof this.ctx.resume === "function") {
      this.ctx.resume().catch(() => {});
    }
    return true;
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    return this.muted;
  }

  toggleMute() {
    return this.setMuted(!this.muted);
  }

  _playTone({ freqStart, freqEnd = freqStart, durationSec = 0.14, gainPeak = 0.08, type = "sine" }) {
    if (this.muted || !this.ctx) return false;
    try {
      const now = this.ctx.currentTime || 0;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, now);
      if (freqEnd !== freqStart && typeof osc.frequency.exponentialRampToValueAtTime === "function") {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + durationSec);
      }

      gain.gain.setValueAtTime(0.0001, now);
      if (typeof gain.gain.linearRampToValueAtTime === "function") {
        gain.gain.linearRampToValueAtTime(gainPeak, now + 0.015);
      }
      if (typeof gain.gain.exponentialRampToValueAtTime === "function") {
        gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
      }

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + durationSec + 0.02);
      return true;
    } catch {
      return false;
    }
  }

  playClick() {
    if (!this.unlock()) return false;
    return this._playTone({ freqStart: 520, freqEnd: 420, durationSec: 0.06, gainPeak: 0.04, type: "triangle" });
  }

  playTargetLocked() {
    if (!this.unlock()) return false;
    return this._playTone({ freqStart: 587.33, freqEnd: 880, durationSec: 0.22, gainPeak: 0.07, type: "sine" });
  }

  playLevelComplete() {
    if (!this.unlock()) return false;
    const ok1 = this._playTone({ freqStart: 523.25, freqEnd: 523.25, durationSec: 0.24, gainPeak: 0.07, type: "sine" });
    const ok2 = this._playTone({ freqStart: 783.99, freqEnd: 1046.5, durationSec: 0.38, gainPeak: 0.06, type: "sine" });
    return ok1 || ok2;
  }

  playHazardHit(nowMs = Date.now()) {
    if (nowMs - this._lastHazardMs < 260) return false;
    if (!this.unlock()) return false;
    this._lastHazardMs = nowMs;
    return this._playTone({ freqStart: 160, freqEnd: 92, durationSec: 0.14, gainPeak: 0.06, type: "sawtooth" });
  }

  playGameOver() {
    if (!this.unlock()) return false;
    return this._playTone({ freqStart: 246.94, freqEnd: 130.81, durationSec: 0.42, gainPeak: 0.07, type: "triangle" });
  }

  destroy() {
    if (this.ctx && typeof this.ctx.close === "function") {
      try {
        this.ctx.close().catch(() => {});
      } catch {
        // Ignore close errors
      }
    }
    this.ctx = null;
  }
}
