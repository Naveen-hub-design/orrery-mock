export const APP_CONFIG = Object.freeze({
  title: "Orrery Sextant",
  phase: "Phase 16/17 – Final Integration & Optimization",
  canvas: Object.freeze({
    logicalWidth: 1280,
    logicalHeight: 720,
    maxDevicePixelRatio: 2,
    paddingPx: 16
  }),
  loop: Object.freeze({
    fixedDeltaSec: 1 / 60,
    maxFrameDeltaSec: 0.05
  }),
  assets: Object.freeze({
    manifestUrl: "./assets/manifest.json",
    requestTimeoutMs: 10000
  }),
  palette: Object.freeze({
    background: "#070b14",
    vignetteEdge: "#04060c",
    gridLine: "rgba(184, 146, 74, 0.16)",
    axisLine: "rgba(184, 146, 74, 0.24)",
    brass: "#d4af64",
    gold: "#f0d28b",
    textPrimary: "#eef2f7",
    textMuted: "#98a4b8"
  })
});
