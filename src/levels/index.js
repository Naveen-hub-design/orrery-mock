import { LEVEL_METADATA, getLevelMeta } from "./metadata.js";
import { LEVEL_1 } from "./level1.js";
import { getAlignmentRule } from "../game/alignment.js";
import { getShoalDefs } from "../game/shoals.js";
import { getTileDefs } from "../game/tiles.js";

const LEVEL_REGISTRY = new Map([[1, LEVEL_1]]);

export function getLevelConfig(levelId) {
  if (LEVEL_REGISTRY.has(levelId)) {
    return LEVEL_REGISTRY.get(levelId);
  }
  const meta = getLevelMeta(levelId);
  return Object.freeze({
    ...meta,
    playerStart: null,
    alignment: getAlignmentRule(meta.id),
    shoals: getShoalDefs(meta.id),
    tiles: getTileDefs(meta.id),
    objectiveText: meta.subtitle
  });
}

export function getAllLevelIds() {
  return LEVEL_METADATA.map((lvl) => lvl.id);
}
