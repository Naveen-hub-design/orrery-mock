import { getLevelMeta } from "./metadata.js";
import { getAlignmentRule } from "../game/alignment.js";
import { getShoalDefs } from "../game/shoals.js";
import { getTileDefs } from "../game/tiles.js";

export const LEVEL_5 = Object.freeze({
  ...getLevelMeta(5),
  playerStart: Object.freeze({
    angleRad: Math.PI,
    radius: 152
  }),
  theme: Object.freeze({
    id: "astral_violet",
    tintColor: "rgba(78, 46, 132, 0.34)",
    vignetteColor: "rgba(12, 6, 26, 0.38)",
    gridColor: "rgba(196, 168, 255, 0.24)",
    axisColor: "rgba(240, 210, 139, 0.3)",
    shoalRim: "rgba(212, 184, 255, 0.52)",
    shoalFill: "rgba(66, 38, 112, 0.68)",
    accentColor: "#c6a7f5",
    geometry: "zodiac"
  }),
  mechanics: Object.freeze({
    orbitTempo: 1.22,
    retrogradeLockBoost: 1.5,
    showConstellation: true
  }),
  alignment: getAlignmentRule(5),
  shoals: getShoalDefs(5),
  tiles: getTileDefs(5),
  objectiveText: "Grand Conjunction: connect all 4 worlds in 90s."
});
