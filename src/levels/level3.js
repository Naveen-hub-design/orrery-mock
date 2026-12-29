import { getLevelMeta } from "./metadata.js";
import { getAlignmentRule } from "../game/alignment.js";
import { getShoalDefs } from "../game/shoals.js";
import { getTileDefs } from "../game/tiles.js";

export const LEVEL_3 = Object.freeze({
  ...getLevelMeta(3),
  playerStart: Object.freeze({
    angleRad: -Math.PI * 0.5,
    radius: 152
  }),
  theme: Object.freeze({
    id: "emerald_astrolabe",
    tintColor: "rgba(22, 98, 86, 0.3)",
    vignetteColor: "rgba(4, 20, 18, 0.34)",
    gridColor: "rgba(125, 211, 168, 0.22)",
    axisColor: "rgba(125, 211, 168, 0.28)",
    shoalRim: "rgba(112, 232, 196, 0.48)",
    shoalFill: "rgba(24, 92, 76, 0.66)",
    accentColor: "#7dd3a8",
    geometry: "astrolabe"
  }),
  mechanics: Object.freeze({
    orbitTempo: 1.1,
    retrogradeLockBoost: 1.0,
    showConstellation: false
  }),
  alignment: getAlignmentRule(3),
  shoals: getShoalDefs(3),
  tiles: getTileDefs(3),
  objectiveText: "Cross-ring transit: lock Venus, then Earth."
});
