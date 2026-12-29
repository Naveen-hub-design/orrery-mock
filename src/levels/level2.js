import { getLevelMeta } from "./metadata.js";
import { getAlignmentRule } from "../game/alignment.js";
import { getShoalDefs } from "../game/shoals.js";
import { getTileDefs } from "../game/tiles.js";

export const LEVEL_2 = Object.freeze({
  ...getLevelMeta(2),
  playerStart: Object.freeze({
    angleRad: -Math.PI * 0.5, // 270° North meridian
    radius: 178               // Safe channel between Venus & outer shoal
  }),
  alignment: getAlignmentRule(2),
  shoals: getShoalDefs(2),
  tiles: getTileDefs(2),
  objectiveText: "Track Venus through its retrograde arc and hold Space or Click to lock."
});
