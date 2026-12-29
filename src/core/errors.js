export function formatError(error) {
  if (error instanceof Error) {
    return error.message || error.name;
  }
  if (typeof error === "string") {
    return error;
  }
  try {
    return JSON.stringify(error);
  } catch {
    return String(error);
  }
}

export class ErrorReporter {
  constructor({ overlayEl = null, messageEl = null, reloadBtn = null } = {}) {
    this.overlayEl = overlayEl;
    this.messageEl = messageEl;
    this.reloadBtn = reloadBtn;
    this.lastError = null;
    this._onReload = () => {
      if (typeof window !== "undefined") {
        window.location.reload();
      }
    };

    if (this.reloadBtn) {
      this.reloadBtn.addEventListener("click", this._onReload);
    }
  }

  report(context, error, { fatal = false } = {}) {
    const detail = formatError(error);
    const message = `[${context}] ${detail}`;
    this.lastError = { context, detail, fatal, timestamp: Date.now() };
    console.error(message, error);

    if (fatal && this.overlayEl && this.messageEl) {
      this.messageEl.textContent = message;
      this.overlayEl.hidden = false;
    }

    return this.lastError;
  }

  destroy() {
    if (this.reloadBtn) {
      this.reloadBtn.removeEventListener("click", this._onReload);
    }
  }
}
