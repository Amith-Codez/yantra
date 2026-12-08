// @ts-check
/** Pure routing, fleet stats, filter, tab keyboard & work-order grouping. */
/** @typedef {Record<string, any>} S */

/** @param {string} target @param {string} cur @param {(h: string) => void} setH @param {() => void} onSame */
export function navigate(target, cur, setH, onSame) { if (cur === target) onSame(); else setH(target); }

/** @param {number} cur @param {number} n @param {string} key @returns {number | null} */
export function getTabTargetIndex(cur, n, key) {
  if (n <= 0) return null;
  if (key === "ArrowRight") return (cur + 1) % n;
  if (key === "ArrowLeft") return (cur - 1 + n) % n;
  return key === "Home" ? 0 : key === "End" ? n - 1 : null;
}

/** @param {string | null} act @param {string} clicked @returns {string | null} */
export const toggleFilter = (act, clicked) => (act === clicked ? null : clicked);

/** @param {S[]} ms @param {S} as @returns {{ total: number, avgHealth: number, counts: Record<string, number>, stopMachines: S[] }} */
export function computeFleetStats(ms, as) {
  /** @type {Record<string, number>} */
  const counts = { STOP_NOW: 0, FIX_THIS_WEEK: 0, WATCH: 0, HEALTHY: 0 };
  /** @type {S[]} */
  const stopMachines = [];
  let sum = 0, n = 0;
  for (const m of ms) {
    const a = as[m.id] || null, v = a ? a.verdict : "HEALTHY";
    counts[v] += 1; if (v === "STOP_NOW") stopMachines.push(m);
    if (a && typeof a.health === "number") { sum += a.health; n += 1; }
  }
  return { total: ms.length, avgHealth: n > 0 ? Math.round(sum / n) : 100, counts, stopMachines };
}

/** @param {S[]} sorted @param {S} as @param {string | null} f */
export const filterFleetMachines = (sorted, as, f) => (!f ? sorted : sorted.filter((m) => (as[m.id]?.verdict || "HEALTHY") === f));

/** @param {Array<{ id: string, kind: string, text: string }>} steps */
export const groupWorkOrderSteps = (steps) =>
  [{ key: "safety", labelKey: "wo_group_safety", iconName: "shield" }, { key: "check", labelKey: "wo_group_check", iconName: "check" },
    { key: "task", labelKey: "wo_group_fix", iconName: "wrench" }, { key: "closing", labelKey: "wo_group_finish", iconName: "gauge" }]
    .map((g) => ({ ...g, steps: steps.filter((s) => s.kind === g.key) })).filter((g) => g.steps.length > 0);
