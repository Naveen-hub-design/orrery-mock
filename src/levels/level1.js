import { getLevelMeta } from "./metadata.js";
import { getAlignmentRule } from "../game/alignment.js";
import { getShoalDefs } from "../game/shoals.js";
import { getTileDefs } from "../game/tiles.js";

export const LEVEL_1 = Object.freeze({
  ...getLevelMeta(1),
  playerStart: Object.freeze({
    angleRad: -Math.PI * 0.5, // North meridian (270°)
    radius: 146               // Safe mid-channel starting radius between Mercury & shoal
  }),
  alignment: getAlignmentRule(1),
  shoals: getShoalDefs(1),
  tiles: getTileDefs(1),
  objectiveText: "Align the sighting reticle with Mercury and hold Space or Click to lock."
});
