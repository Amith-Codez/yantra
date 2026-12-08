// @ts-check
/** Compact machine card: top dot+name+ring, 2-line reason, verdict pill + single action. */
/** @typedef {Record<string, any>} S */
import { el } from "../dom.js";
import { formatTrendSummary, formatVerdictText } from "../format.js";
import { t } from "../i18n.js";
import { icon } from "../icons.js";
import { faultLabel } from "../why.js";
import { renderHealthRing } from "./health-ring.js";
import { meterSeries, renderSpark } from "./sparks.js";

/** @param {S | null} a @returns {string} */
export const pickCardReason = (a) => (!a ? t("trend_need_more")
  : a.held_by_measurement ? t("held_card_reason")
    : a.baseline?.changed_from_baseline ? t("normal_changed", { delta: Math.round((a.baseline.vibration_delta || 0) * 10) / 10 })
      : formatTrendSummary(a.trend, t));

/** Most important likely fault of an assessment, or null (Tractian-style "fault first" line). @param {S | null} a @returns {string | null} */
export const topFaultId = (a) => (a?.faults?.length ? a.faults[0].fault_id : null);
const faultLine = (/** @type {S | null} */ a) => { const f = topFaultId(a); return f ? el("span", { className: "mc-fault" }, faultLabel(f, t)) : null; };

/** @param {S} m @param {S | null} a @param {{ readings?: S[], onCheck: (id: string) => void, onOpen: (id: string) => void }} acts */
export function renderVerdictCard(m, a, acts) {
  const v = a?.verdict || "HEALTHY", sc = typeof a?.health === "number" ? a.health : 100, wo = v === "STOP_NOW" || v === "FIX_THIS_WEEK";
  const stop = (/** @type {Event} */ e) => e.stopPropagation();
  const act = wo
    ? el("a", { href: `#/workorder/${m.id}`, className: "btn mc-act", onClick: stop }, t("view_workorder"))
    : el("button", { type: "button", className: "btn mc-act", onClick: (/** @type {Event} */ e) => { stop(e); acts.onCheck(m.id); } }, t("nav_check"));
  const head = el("div", { className: "mc-head" },
    el("div", { className: "mc-name-wrap" }, el("span", { className: "status-dot", dataset: { verdict: v } }), el("div", { className: "mc-names" },
      el("a", { href: `#/machine/${m.id}`, className: "mc-title", onClick: stop }, m.name), faultLine(a))),
    el("div", { className: "mc-right" }, renderHealthRing(sc, v, { size: 40, stroke: 4 }), el("span", { className: "mc-chev muted", "aria-hidden": "true" }, icon("chevron", 16))));
  return el("article", { className: "machine-card stagger-card", dataset: { verdict: v }, onClick: () => acts.onOpen(m.id) },
    head, renderSpark(meterSeries(acts.readings || []), v, t("spark_delta_title")), el("div", { className: "mc-reason clamp-2" }, pickCardReason(a)),
    el("div", { className: "mc-foot" }, el("span", { className: "verdict-pill mc-pill-desk", dataset: { verdict: v } }, formatVerdictText(v, t)), act));
}
