// @ts-check
/** Machine detail view: verdict, trend chart + table, baseline, OEM limits, faults. */
/** @typedef {Record<string, any>} S */
import { renderReadingsTable, renderTrendChart } from "../components/trend-chart.js";
import { buildWhyDetails } from "../components/verdict-card.js";
import { el } from "../dom.js";
import { formatNum, formatTrendSummary, formatVerdict } from "../format.js";
import { t } from "../i18n.js";

/** @param {unknown} v */
const isSet = (v) => v !== null && v !== undefined;

/** @param {S} m @param {S[]} r @param {(id: string, v: number | null, tr: number | null) => void} onSet */
function buildBaselineButtons(m, r, onSet) {
  const btns = el("div", { className: "row" });
  const latest = [...r].reverse().find((x) => x.mode === "meter" && x.vibration_rms !== null);
  if (latest) {
    const ok = isSet(latest.bearing_temp_c) && isSet(latest.ambient_temp_c);
    const rise = ok ? Math.round((latest.bearing_temp_c - latest.ambient_temp_c) * 10) / 10 : null;
    btns.append(el("button", { type: "button", onClick: () => onSet(m.id, latest.vibration_rms, rise) }, `🎯 ${t("normal_reset_btn")}`));
  }
  if (isSet(m.baseline_vibration_rms)) btns.append(el("button", { type: "button", className: "btn-ghost", onClick: () => onSet(m.id, null, null) }, t("normal_clear_btn")));
  return btns;
}

/** @param {S} m @param {S[]} r @param {(id: string, v: number | null, tr: number | null) => void} onSet @param {S | null} a */
function buildBaselineCard(m, r, onSet, a) {
  const b = a && a.baseline ? a.baseline : {};
  const vibTxt = isSet(b.baseline_vibration_rms) ? t("normal_vib", { val: formatNum(b.baseline_vibration_rms, 2) }) : t("normal_none");
  const tempEl = isSet(b.baseline_temp_rise_c) ? el("p", { className: "muted" }, t("normal_temp", { val: formatNum(b.baseline_temp_rise_c, 1) })) : null;
  const shiftEl = b.changed_from_baseline ? el("div", { className: "hint-box" }, t("normal_changed", { delta: formatNum(b.vibration_delta, 1) })) : null;
  return el("section", { className: "card stack" }, el("h2", {}, t("normal_level_title")), el("p", {}, vibTxt), tempEl, shiftEl, buildBaselineButtons(m, r, onSet));
}

/** @param {S | null} a */
function buildSummaryCard(a) {
  const v = a ? a.verdict : "HEALTHY";
  return el("section", { className: "card verdict-card stack", dataset: { verdict: v } },
    el("div", { className: "row-between" }, el("span", { className: "verdict-pill", dataset: { verdict: v } }, formatVerdict(v, t)), el("div", { className: "big-score" }, a ? `${a.health}` : "—")),
    el("p", { className: "muted" }, a ? formatTrendSummary(a.trend, t) : t("trend_need_more")),
    a ? buildWhyDetails(a) : null);
}

/** @param {S} m @param {S[]} cls */
function resolveBounds(m, cls) {
  if (m.custom_limits) return m.custom_limits;
  const c = cls.find((x) => x.id === m.machine_class);
  return c ? { ab: c.ab, bc: c.bc, cd: c.cd } : { ab: 1.4, bc: 2.8, cd: 4.5 };
}

/** @param {S} state @param {string} id @param {S[]} classes @param {{ onOpenCheck: (id: string) => void, onSetBaseline: (id: string, v: number | null, tr: number | null) => void }} actions */
export function renderMachineView(state, id, classes, actions) {
  const m = state.machines.find((/** @type {S} */ x) => x.id === id);
  if (!m) return el("div", { className: "card" }, el("h1", {}, "Machine not found"));
  const a = state.assessmentsByMachine[m.id] || null, r = state.readingsByMachine[m.id] || [], bounds = resolveBounds(m, classes);
  const head = el("div", { className: "page-head" }, el("h1", {}, m.name), el("div", { className: "row" },
    el("button", { type: "button", className: "btn-accent", onClick: () => actions.onOpenCheck(m.id) }, `🩺 ${t("nav_check")}`),
    el("a", { href: `#/workorder/${m.id}`, className: "btn" }, `📋 ${t("view_workorder")}`)));
  const faults = a ? a.faults : [];
  const items = faults.length ? faults.map((/** @type {S} */ f) => el("li", {}, f.fault_id.replaceAll("_", " "))) : [el("li", { className: "muted" }, t("no_faults"))];
  return el("section", { className: "stack" }, head, buildSummaryCard(a),
    el("section", { className: "card stack" }, el("h2", {}, t("detail_chart_title")), renderTrendChart(r, bounds), el("details", {}, el("summary", {}, t("detail_table_toggle")), renderReadingsTable(r))),
    buildBaselineCard(m, r, actions.onSetBaseline, a),
    el("section", { className: "card stack" }, el("h2", {}, t("oem_limits_title")), el("p", {}, `${m.custom_limits ? "OEM" : t("oem_limits_default")}: ${bounds.ab} / ${bounds.bc} / ${bounds.cd} mm/s`)),
    el("section", { className: "card stack" }, el("h2", {}, t("detail_faults_title")), el("ul", { className: "stack" }, ...items)));
}
