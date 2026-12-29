import { getLevelMeta } from "./metadata.js";
import { getAlignmentRule } from "../game/alignment.js";
import { getShoalDefs } from "../game/shoals.js";
import { getTileDefs } from "../game/tiles.js";

export const LEVEL_5 = Object.freeze({
  ...getLevelMeta(5),
  playerStart: Object.freeze({
    angleRad: Math.PI,        // 180° West meridian (clear of all 6 tiles)
    radius: 152               // Safe mid-inner channel
  }),
  alignment: getAlignmentRule(5),
  shoals: getShoalDefs(5),
  tiles: getTileDefs(5),
  objectiveText: "Lock Mercury, Venus, Earth, and Mars in sequence before the 90s transit ends."
});
