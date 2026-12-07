// @ts-check
/** This Week planner view. */
/** @typedef {Record<string, any>} S */
import { el } from "../dom.js";
import { formatShortDate } from "../format.js";
import { getActiveLang, t } from "../i18n.js";

/** @param {S} tk @param {string} lang */
function taskItem(tk, lang) {
  const title = tk.title?.[lang] || tk.title?.en || tk.task_id;
  return el("li", { className: "step-item" }, el("span", { className: "step-badge" }, `${tk.est_hours}h`),
    el("div", { className: "stack" }, el("strong", {}, `${tk.machine_name}: ${title}`), el("a", { href: `#/workorder/${tk.machine_id}`, className: "btn" }, `📋 ${t("view_workorder")}`)));
}

/** @param {S} win @param {string} lang */
function windowCard(win, lang) {
  const body = win.tasks.length ? el("ul", { className: "step-list" }, ...win.tasks.map((/** @type {S} */ tk) => taskItem(tk, lang))) : el("p", { className: "muted" }, t("week_no_tasks"));
  return el("section", { className: "card stack" },
    el("div", { className: "row-between" }, el("h2", {}, `${win.label} (${formatShortDate(win.start, lang)})`), el("strong", {}, t("week_window_cap", { used: win.used_hours, cap: win.capacity_hours }))),
    body);
}

/** @param {S[]} unplaced @param {string} lang */
function unplacedCard(unplaced, lang) {
  if (!unplaced?.length) return null;
  const rows = unplaced.map((u) => {
    const key = u.reason === "after_deadline" ? "reason_after_deadline" : "reason_no_capacity";
    const title = u.task.title?.[lang] || u.task.title?.en || u.task.task_id;
    return el("li", { className: "step-item" }, el("span", { className: "step-badge" }, "!"),
      el("div", {}, el("strong", {}, `${u.task.machine_name}: ${title}`), el("div", { className: "muted" }, t(key, { extra: u.extra_hours_needed }))));
  });
  return el("section", { className: "card stack" }, el("h2", {}, `⚠️ ${t("week_unplaced")}`), el("ul", { className: "step-list" }, ...rows));
}

/** @param {S} state @param {S | null} plan @param {{ onTechChange: (n: number) => void }} actions */
export function renderWeekView(state, plan, actions) {
  const lang = getActiveLang();
  const inp = el("input", { id: "week-techs", type: "number", min: "1", max: "20", value: String(state.technicians || 1),
    onChange: (/** @type {Event} */ ev) => actions.onTechChange(Math.min(20, Math.max(1, Number(/** @type {HTMLInputElement} */ (ev.target).value || 1)))) });
  const head = el("div", { className: "page-head" }, el("h1", {}, t("week_title")), el("div", { className: "row" }, el("label", { for: "week-techs" }, t("week_techs")), inp));
  if (!plan) return el("section", { className: "stack" }, head, el("div", { className: "skeleton" }));
  const imm = plan.immediate?.length
    ? el("section", { className: "card verdict-card stack", dataset: { verdict: "STOP_NOW" } }, el("h2", {}, `⛔ ${t("week_immediate")}`), el("ul", { className: "step-list" }, ...plan.immediate.map((/** @type {S} */ tk) => taskItem(tk, lang))))
    : null;
  return el("section", { className: "stack" }, head, imm, ...(plan.windows || []).map((/** @type {S} */ w) => windowCard(w, lang)), unplacedCard(plan.unplaced, lang));
}
