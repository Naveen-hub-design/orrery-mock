import { LEVEL_METADATA } from "./metadata.js";
import { LEVEL_1 } from "./level1.js";
import { LEVEL_2 } from "./level2.js";
import { LEVEL_3 } from "./level3.js";
import { LEVEL_4 } from "./level4.js";
import { LEVEL_5 } from "./level5.js";

const LEVEL_REGISTRY = new Map([
  [1, LEVEL_1],
  [2, LEVEL_2],
  [3, LEVEL_3],
  [4, LEVEL_4],
  [5, LEVEL_5]
]);

export function getLevelConfig(levelId) {
  return LEVEL_REGISTRY.get(levelId) || LEVEL_1;
}

export function getAllLevelIds() {
  return LEVEL_METADATA.map((lvl) => lvl.id);
}
