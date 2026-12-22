export const AWARD_LEVEL_ORDER = [
  "PhD",
  "Master",
  "Postgraduate Diploma",
  "Bachelor",
  "HND",
  "Diploma",
  "Certificate",
  "Foundation",
];

/**
 * Sort award level group keys highest-first to match backend LEVEL_ORDER.
 */
export function sortAwardLevels(levels = []) {
  return [...levels].sort((a, b) => {
    const idxA = AWARD_LEVEL_ORDER.indexOf(a);
    const idxB = AWARD_LEVEL_ORDER.indexOf(b);
    const rankA = idxA === -1 ? AWARD_LEVEL_ORDER.length : idxA;
    const rankB = idxB === -1 ? AWARD_LEVEL_ORDER.length : idxB;
    if (rankA !== rankB) return rankA - rankB;
    return String(a).localeCompare(String(b));
  });
}
