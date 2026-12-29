export const LEVEL_METADATA = Object.freeze([
  Object.freeze({
    id: 1,
    numeral: "I",
    name: "Inner Meridian",
    subtitle: "Single-body alignment with Mercury"
  }),
  Object.freeze({
    id: 2,
    numeral: "II",
    name: "Morning Star",
    subtitle: "Dual-ring sighting across Venus"
  }),
  Object.freeze({
    id: 3,
    numeral: "III",
    name: "Vernal Arc",
    subtitle: "Moving phase sync with Earth"
  }),
  Object.freeze({
    id: 4,
    numeral: "IV",
    name: "Red Opposition",
    subtitle: "Wide-arc calibration to Mars"
  }),
  Object.freeze({
    id: 5,
    numeral: "V",
    name: "Grand Conjunction",
    subtitle: "Multi-body harmonic alignment"
  })
]);

export function getLevelMeta(levelId) {
  return LEVEL_METADATA.find((lvl) => lvl.id === levelId) || LEVEL_METADATA[0];
}
