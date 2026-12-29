import { getLevelMeta } from "./metadata.js";
import { getAlignmentRule } from "../game/alignment.js";
import { getShoalDefs } from "../game/shoals.js";
import { getTileDefs } from "../game/tiles.js";

export const LEVEL_4 = Object.freeze({
  ...getLevelMeta(4),
  playerStart: Object.freeze({
    angleRad: Math.PI,        // 180° West meridian (clear of tile arcs)
    radius: 152               // Safe inner-mid channel
  }),
  alignment: getAlignmentRule(4),
  shoals: getShoalDefs(4),
  tiles: getTileDefs(4),
  objectiveText: "Hold fine calibration on Mars across the wide outer ring."
});
