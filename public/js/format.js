// @ts-check
/** Pure formatting helpers for verdicts, trends, dates, and WhatsApp text. */

/** @type {Record<string, string>} */
const ICONS = { HEALTHY: "✅", WATCH: "👀", FIX_THIS_WEEK: "🔧", STOP_NOW: "⛔" };

/** @param {string} v @returns {string} */
export const verdictIcon = (v) => ICONS[v] || "ℹ️";

/** @param {string} v @param {(k: string, vars?: Record<string, string | number>) => string} tr @returns {string} */
export const formatVerdict = (v, tr) => `${verdictIcon(v)} ${tr(`verdict_${v}`)}`;

/** @param {{ status?: string, days_to_next_zone?: number | null, next_zone?: string | null } | null | undefined} trend @param {(k: string, vars?: Record<string, string | number>) => string} tr @returns {string} */
export function formatTrendSummary(trend, tr) {
  if (!trend || trend.status === "insufficient_data") return tr("trend_need_more");
  if (trend.status === "stable") return tr("trend_stable");
  if (trend.status === "beyond_horizon") return tr("trend_beyond");
  if (trend.days_to_next_zone !== null && trend.days_to_next_zone !== undefined) {
    return tr("days_to_next", { days: trend.days_to_next_zone, zone: trend.next_zone || "" });
  }
  return tr("trend_worsening_d");
}

/** @param {string} iso @param {string} [lang] @returns {string} */
export function formatShortDate(iso, lang = "en") {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(lang === "hi" ? "hi-IN" : lang === "mr" ? "mr-IN" : "en-IN", { day: "numeric", month: "short" });
}

/** @param {number | null | undefined} value @param {number} [digits] @returns {string} */
export const formatNum = (value, digits = 1) =>
  value === null || value === undefined || Number.isNaN(value) ? "—" : Number(value).toFixed(digits);

/** @param {{ machine_name: string, steps: Array<{id: string, kind: string, text: string}>, est_hours: number, parts: string[] }} wo @param {(k: string, vars?: Record<string, string | number>) => string} tr @returns {string} */
export function formatWorkOrderText(wo, tr) {
  const lines = [`*Yantra ${tr("wo_title")}: ${wo.machine_name}*`, ""];
  for (const s of wo.steps) lines.push(`${s.id}. ${s.text}`);
  lines.push("", tr("wo_hours", { hours: wo.est_hours }));
  if (wo.parts.length > 0) lines.push(`${tr("wo_parts")}: ${wo.parts.join(", ")}`);
  return lines.join("\n");
}
