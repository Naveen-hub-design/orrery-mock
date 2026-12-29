import { APP_CONFIG } from "./config.js";
import { ErrorReporter } from "./core/errors.js";
import { CanvasController } from "./core/canvas.js";
import { AssetLoader } from "./core/assets.js";
import { Renderer } from "./render/renderer.js";
import { Game } from "./core/game.js";

function setBanner(el, text) {
  if (!el) return;
  if (!text) {
    el.hidden = true;
    el.textContent = "";
    return;
  }
  el.textContent = text;
  el.hidden = false;
}

async function bootstrap() {
  const bannerEl = document.getElementById("status-banner");
  const errorReporter = new ErrorReporter({
    overlayEl: document.getElementById("error-overlay"),
    messageEl: document.getElementById("error-message"),
    reloadBtn: document.getElementById("error-reload")
  });

  window.addEventListener("error", (event) => {
    errorReporter.report("window-error", event.error || event.message, { fatal: true });
  });
  window.addEventListener("unhandledrejection", (event) => {
    errorReporter.report("unhandled-rejection", event.reason, { fatal: true });
  });

  try {
    setBanner(bannerEl, "Initializing canvas...");
    const canvas = document.getElementById("game-canvas");
    const canvasController = new CanvasController(canvas, APP_CONFIG.canvas);

    setBanner(bannerEl, "Loading assets...");
    const assets = new AssetLoader({ timeoutMs: APP_CONFIG.assets.requestTimeoutMs });
    const manifestSummary = await assets.loadManifest(APP_CONFIG.assets.manifestUrl, ({ loaded, total }) => {
      if (total > 0) {
        setBanner(bannerEl, `Loading assets (${loaded}/${total})...`);
      }
    });

    const renderer = new Renderer(APP_CONFIG);
    const game = new Game({
      config: APP_CONFIG,
      canvasController,
      renderer,
      assets,
      errorReporter
    });

    game.start();
    setBanner(bannerEl, `Ready · ${manifestSummary.loadedCount}/${manifestSummary.totalCount} assets loaded`);
    setTimeout(() => setBanner(bannerEl, ""), 2200);

    // Expose read-only reference for inspection/testing without polluting app logic
    window.__ORRERY_FOUNDATION__ = {
      config: APP_CONFIG,
      manifestSummary,
      getState: () => ({ ...game.state })
    };
  } catch (error) {
    setBanner(bannerEl, "");
    errorReporter.report("bootstrap", error, { fatal: true });
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", bootstrap, { once: true });
} else {
  bootstrap();
}
