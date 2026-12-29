import { getLevelMeta } from "./metadata.js";
import { getAlignmentRule } from "../game/alignment.js";
import { getShoalDefs } from "../game/shoals.js";
import { getTileDefs } from "../game/tiles.js";

export const LEVEL_1 = Object.freeze({
  ...getLevelMeta(1),
  playerStart: Object.freeze({
    angleRad: -Math.PI * 0.5,
    radius: 146
  }),
  theme: Object.freeze({
    id: "solar_amber",
    tintColor: "rgba(38, 66, 108, 0.24)",
    vignetteColor: "rgba(8, 12, 22, 0.2)",
    gridColor: "rgba(212, 175, 100, 0.22)",
    axisColor: "rgba(212, 175, 100, 0.3)",
    shoalRim: "rgba(156, 217, 242, 0.42)",
    shoalFill: "rgba(36, 78, 106, 0.62)",
    accentColor: "#f0d28b",
    geometry: "meridian"
  }),
  mechanics: Object.freeze({
    orbitTempo: 0.9,
    retrogradeLockBoost: 1.0,
    showConstellation: false
  }),
  alignment: getAlignmentRule(1),
  shoals: getShoalDefs(1),
  tiles: getTileDefs(1),
  objectiveText: "Sight Mercury and hold Space / Click to lock."
});
