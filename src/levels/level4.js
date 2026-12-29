import { getLevelMeta } from "./metadata.js";
import { getAlignmentRule } from "../game/alignment.js";
import { getShoalDefs } from "../game/shoals.js";
import { getTileDefs } from "../game/tiles.js";

export const LEVEL_4 = Object.freeze({
  ...getLevelMeta(4),
  playerStart: Object.freeze({
    angleRad: Math.PI,
    radius: 152
  }),
  theme: Object.freeze({
    id: "crimson_opposition",
    tintColor: "rgba(136, 42, 32, 0.32)",
    vignetteColor: "rgba(26, 6, 4, 0.38)",
    gridColor: "rgba(235, 134, 98, 0.24)",
    axisColor: "rgba(235, 134, 98, 0.3)",
    shoalRim: "rgba(255, 152, 118, 0.52)",
    shoalFill: "rgba(128, 38, 28, 0.68)",
    accentColor: "#f09466",
    geometry: "radar"
  }),
  mechanics: Object.freeze({
    orbitTempo: 1.38,
    retrogradeLockBoost: 1.0,
    showConstellation: false
  }),
  alignment: getAlignmentRule(4),
  shoals: getShoalDefs(4),
  tiles: getTileDefs(4),
  objectiveText: "High-tempo storm (1.38×): lock Mars with fine precision."
});
