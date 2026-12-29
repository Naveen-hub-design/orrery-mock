const STORAGE_KEY = "orrery_sextant_progress_v1";

function safeGetStorage() {
  try {
    if (typeof globalThis !== "undefined" && globalThis.localStorage) {
      return globalThis.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export class ProgressionTracker {
  constructor(totalLevels = 5, storage = safeGetStorage()) {
    this.totalLevels = totalLevels;
    this.storage = storage;
    this.maxUnlockedLevel = 1;
    this.bestTimes = {};
    this.completedLevels = new Set();
    this.load();
  }

  load() {
    if (!this.storage) return;
    try {
      const raw = this.storage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") {
        const unlocked = Number(parsed.maxUnlockedLevel);
        if (Number.isFinite(unlocked)) {
          this.maxUnlockedLevel = Math.max(1, Math.min(this.totalLevels, Math.floor(unlocked)));
        }
        if (Array.isArray(parsed.completedLevels)) {
          for (const id of parsed.completedLevels) {
            const num = Number(id);
            if (num >= 1 && num <= this.totalLevels) this.completedLevels.add(num);
          }
        }
        if (parsed.bestTimes && typeof parsed.bestTimes === "object") {
          for (const [k, v] of Object.entries(parsed.bestTimes)) {
            const num = Number(v);
            if (Number.isFinite(num) && num >= 0) this.bestTimes[k] = num;
          }
        }
      }
    } catch {
      // Ignore corrupt storage cleanly
    }
  }

  save() {
    if (!this.storage) return;
    try {
      this.storage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          maxUnlockedLevel: this.maxUnlockedLevel,
          completedLevels: [...this.completedLevels],
          bestTimes: this.bestTimes
        })
      );
    } catch {
      // Ignore quota/privacy errors cleanly
    }
  }

  isUnlocked(levelId) {
    return levelId >= 1 && levelId <= this.maxUnlockedLevel;
  }

  isCompleted(levelId) {
    return this.completedLevels.has(levelId);
  }

  getBestTime(levelId) {
    const val = this.bestTimes[String(levelId)];
    return Number.isFinite(val) ? val : null;
  }

  recordCompletion(levelId, clearTimeSec) {
    const id = Math.max(1, Math.min(this.totalLevels, Number(levelId) || 1));
    this.completedLevels.add(id);

    const safeTime = Number.isFinite(clearTimeSec) ? Math.max(0, clearTimeSec) : 0;
    const prevBest = this.getBestTime(id);
    if (prevBest === null || safeTime < prevBest) {
      this.bestTimes[String(id)] = safeTime;
    }

    if (id + 1 <= this.totalLevels && id + 1 > this.maxUnlockedLevel) {
      this.maxUnlockedLevel = id + 1;
    }

    this.save();
  }

  reset() {
    this.maxUnlockedLevel = 1;
    this.bestTimes = {};
    this.completedLevels.clear();
    this.save();
  }
}
