// @ts-check
/** Fleet board home view. */

import { renderVerdictCard } from "../components/verdict-card.js";
import { el } from "../dom.js";
import { t } from "../i18n.js";

const prio = (/** @type {Record<string, any> | undefined} */ a) => (a && a.risk ? a.risk.priority : -1);
const days = (/** @type {Record<string, any> | undefined} */ a) => (a && a.trend && a.trend.days_to_next_zone !== null ? a.trend.days_to_next_zone : Number.POSITIVE_INFINITY);

/** @param {Array<Record<string, any>>} machines @param {Record<string, any>} map @returns {Array<Record<string, any>>} */
function sortMachines(machines, map) {
  return [...machines].sort((a, b) => (prio(map[b.id]) - prio(map[a.id])) || (days(map[a.id]) - days(map[b.id])) || a.name.localeCompare(b.name));
}

/** @param {Record<string, any>} state @param {{ onOpenCheck: (id?: string) => void, onSimulate: () => void, onUndo: () => void, onLoadSample: () => void }} actions @returns {HTMLElement} */
export function renderFleetView(state, actions) {
  const controls = el("div", { className: "row" }, el("button", { type: "button", className: "btn-accent", onClick: () => actions.onOpenCheck() }, `🩺 ${t("check_machine_btn")}`));
  if (state.machines.some((/** @type {any} */ m) => Boolean(m.drift))) controls.append(el("button", { type: "button", onClick: actions.onSimulate }, `⏩ ${t("simulate_7d")}`));
  if (state.lastSaved) controls.append(el("button", { type: "button", className: "btn-ghost", onClick: actions.onUndo }, `↩️ ${t("undo_btn")}`));
  const root = el("section", { className: "stack" }, el("div", { className: "page-head" }, el("h1", {}, t("fleet_title")), controls));
  if (state.pendingSyncIds.length > 0) root.append(el("div", { className: "hint-box", role: "status" }, t("offline_saved")));
  if (state.machines.length === 0) {
    root.append(el("div", { className: "card stack" }, el("p", {}, t("welcome_sub")), el("div", { className: "row" },
      el("button", { type: "button", className: "btn-accent", onClick: actions.onLoadSample }, `🏭 ${t("welcome_sample")}`),
      el("a", { href: "#/settings", className: "btn" }, `⚙️ ${t("nav_settings")}`))));
    return root;
  }
  root.append(el("div", { className: "fleet-grid" }, ...sortMachines(state.machines, state.assessmentsByMachine).map((m) =>
    renderVerdictCard(m, state.assessmentsByMachine[m.id] || null, { onCheck: (id) => actions.onOpenCheck(id) }))));
  return root;
}
