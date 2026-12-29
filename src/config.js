export const APP_CONFIG = Object.freeze({
  title: "Orrery Sextant",
  phase: "Phase 04 – Core Engine",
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
    gridLine: "rgba(184, 146, 74, 0.14)",
    axisLine: "rgba(184, 146, 74, 0.28)",
    brass: "#d4af64",
    textPrimary: "#eef2f7",
    textMuted: "#98a4b8"
  })
});
