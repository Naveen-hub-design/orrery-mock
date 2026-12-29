import { getLevelMeta } from "./metadata.js";
import { getAlignmentRule } from "../game/alignment.js";
import { getShoalDefs } from "../game/shoals.js";
import { getTileDefs } from "../game/tiles.js";

export const LEVEL_3 = Object.freeze({
  ...getLevelMeta(3),
  playerStart: Object.freeze({
    angleRad: -Math.PI * 0.5, // 270° North meridian
    radius: 152               // Clear of mid shoals and tiles
  }),
  alignment: getAlignmentRule(3),
  shoals: getShoalDefs(3),
  tiles: getTileDefs(3),
  objectiveText: "Match Earth's moving epicycle arm while avoiding counter-drifting shoals."
});
