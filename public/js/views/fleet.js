// @ts-check
/** Control Room Fleet bento dashboard and toggle filter grid. */
/** @typedef {Record<string, any>} S */
import { renderHealthRing } from "../components/health-ring.js";
import { renderVerdictCard } from "../components/verdict-card.js";
import { el } from "../dom.js";
import { getActiveLang, t } from "../i18n.js";
import { icon } from "../icons.js";
import { computeFleetStats, filterFleetMachines, toggleFilter } from "../router.js";

const pri = (/** @type {S | undefined} */ a) => (a && a.risk ? a.risk.priority : -1);
const daysOf = (/** @type {S | undefined} */ a) => (a?.trend?.days_to_next_zone === null || a?.trend?.days_to_next_zone === undefined ? 1e9 : a.trend.days_to_next_zone);
const sortM = (/** @type {S[]} */ ms, /** @type {S} */ as) => [...ms].sort((a, b) => (pri(as[b.id]) - pri(as[a.id]) || daysOf(as[a.id]) - daysOf(as[b.id])) || a.name.localeCompare(b.name));
const sumLine = (/** @type {S} */ st) => (st.counts.STOP_NOW > 0 ? t("fleet_summary_stop", { stop: st.counts.STOP_NOW, fix: st.counts.FIX_THIS_WEEK })
  : st.counts.FIX_THIS_WEEK > 0 ? t("fleet_summary_fix", { fix: st.counts.FIX_THIS_WEEK, watch: st.counts.WATCH }) : t("fleet_summary_ok", { total: st.total }));

/** @param {S} stats @param {S} acts @param {S} state */
function hdr(stats, acts, state) {
  const loc = { hi: "hi-IN", mr: "mr-IN", en: "en-IN" }[getActiveLang()] || "en-IN";
  const today = new Date().toLocaleDateString(loc, { weekday: "short", day: "numeric", month: "short" }), tools = el("div", { className: "fleet-tools" });
  const icBtn = (/** @type {string} */ k, /** @type {string} */ i, /** @type {() => void} */ fn) => el("button", { type: "button", className: "btn-ghost btn-icon", title: t(k), "aria-label": t(k), onClick: fn }, icon(i, 16));
  if (state.machines.some((m) => Boolean(m.drift))) tools.append(icBtn("simulate_7d", "play", acts.onSimulate));
  if (state.lastSaved) tools.append(icBtn("undo_btn", "undo", acts.onUndo));
  return el("div", { className: "stack-sm" }, el("div", { className: "fleet-title-row" }, el("h1", {}, t("shop_floor_today", { date: today })), tools), el("p", { className: "muted" }, sumLine(stats)));
}

/** @param {S} stats @param {string | null} act @param {(v: string | null) => void} onF */
function bento(stats, act, onF) {
  const avgV = stats.counts.STOP_NOW ? "STOP_NOW" : stats.counts.FIX_THIS_WEEK ? "FIX_THIS_WEEK" : stats.counts.WATCH ? "WATCH" : "HEALTHY";
  const h = el("div", { className: "bento-tile bento-health" }, renderHealthRing(stats.avgHealth, avgV, { size: 64, stroke: 6 }),
    el("div", { className: "stack-sm bento-health-meta" }, el("span", { className: "caps" }, t("fleet_avg_health")), el("strong", { className: "muted" }, `${stats.total} ${t("settings_machines")}`)));
  const tiles = ["STOP_NOW", "FIX_THIS_WEEK", "WATCH", "HEALTHY"].map((v) => el("button", {
    type: "button", className: "bento-tile filter-tile", "aria-pressed": act === v ? "true" : "false", onClick: () => onF(toggleFilter(act, v)),
  }, el("div", { className: "row" }, el("span", { className: "status-dot", dataset: { verdict: v } }), el("span", { className: "caps" }, t(`verdict_${v}`))), el("span", { className: "tile-val num" }, `${stats.counts[v] || 0}`)));
  return el("div", { className: "bento-row" }, h, el("div", { className: "bento-counters" }, ...tiles));
}

/** @param {S} state @param {string | null} activeFilter @param {S} acts */
export function renderFleetView(state, activeFilter, acts) {
  if (!state.machines.length) return el("section", { className: "card stack" }, el("h1", {}, t("fleet_title")), el("p", { className: "muted" }, t("welcome_sub")),
    el("div", { className: "row" }, el("button", { type: "button", className: "btn-accent", onClick: acts.onLoadSample }, icon("play", 16), t("welcome_sample")), el("a", { href: "#/settings", className: "btn" }, icon("settings", 16), t("nav_settings"))));
  const sorted = sortM(state.machines, state.assessmentsByMachine), stats = computeFleetStats(state.machines, state.assessmentsByMachine);
  const stopEl = el("div", { "aria-live": "polite" }, stats.stopMachines.length
    ? el("div", { className: "alert-chip" }, icon("alert", 16), el("span", {}, t("alert_must_stop", { names: stats.stopMachines.map((m) => m.name).join(", ") })), el("a", { href: `#/workorder/${stats.stopMachines[0].id}` }, `${t("danger_view_btn")} →`)) : null);
  const grid = el("div", { className: "fleet-grid grid-fade" }, ...filterFleetMachines(sorted, state.assessmentsByMachine, activeFilter)
    .map((m) => renderVerdictCard(m, state.assessmentsByMachine[m.id] || null, { onCheck: acts.onOpenCheck, onOpen: acts.onOpenMachine })));
  return el("section", { className: "stack fleet-stack" }, hdr(stats, acts, state), stopEl, bento(stats, activeFilter, acts.onFilter), grid);
}
