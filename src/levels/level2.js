import { getLevelMeta } from "./metadata.js";
import { getAlignmentRule } from "../game/alignment.js";
import { getShoalDefs } from "../game/shoals.js";
import { getTileDefs } from "../game/tiles.js";

export const LEVEL_2 = Object.freeze({
  ...getLevelMeta(2),
  playerStart: Object.freeze({
    angleRad: -Math.PI * 0.5,
    radius: 178
  }),
  theme: Object.freeze({
    id: "twilight_rose",
    tintColor: "rgba(120, 56, 98, 0.28)",
    vignetteColor: "rgba(22, 8, 20, 0.32)",
    gridColor: "rgba(232, 176, 198, 0.22)",
    axisColor: "rgba(232, 176, 198, 0.28)",
    shoalRim: "rgba(244, 184, 202, 0.48)",
    shoalFill: "rgba(110, 48, 76, 0.64)",
    accentColor: "#f5c2d1",
    geometry: "crescent"
  }),
  mechanics: Object.freeze({
    orbitTempo: 1.0,
    retrogradeLockBoost: 2.0,
    showConstellation: false
  }),
  alignment: getAlignmentRule(2),
  shoals: getShoalDefs(2),
  tiles: getTileDefs(2),
  objectiveText: "Lock Venus — 2× lock speed during retrograde (↺)."
});
