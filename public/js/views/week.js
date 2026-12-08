// @ts-check
/** Control Room This Week horizontal board. */
/** @typedef {Record<string, any>} S */
import { renderLoadError } from "../components/load-error.js";
import { renderTickMeter } from "../components/sparks.js";
import { el } from "../dom.js";
import { formatShortDate } from "../format.js";
import { getActiveLang, t } from "../i18n.js";
import { icon } from "../icons.js";

/** @param {S} tk @param {string} lang @param {string | null} [note] */
const chip = (tk, lang, note = null) => el("article", { className: "job-chip" },
  el("div", { className: "row-between" }, el("strong", {}, tk.machine_name), el("span", { className: "chip num" }, `${tk.est_hours}h`)),
  el("div", { className: "muted clamp-2" }, tk.title?.[lang] || tk.title?.en || tk.task_id),
  note ? el("div", { className: "caps" }, note) : null,
  el("div", { className: "row-between" }, el("a", { href: `#/workorder/${tk.machine_id}`, className: "btn mc-act" }, t("view_workorder"))));

/** @param {S} w @param {string} lang */
function winCol(w, lang) {
  const cap = Number(w.capacity_hours || 0), used = Number(w.used_hours || 0), dt = new Date(w.start);
  const hh = Number.isNaN(dt.getTime()) ? "" : ` · ${dt.toISOString().slice(11, 16)}`;
  const body = w.tasks.length ? w.tasks.map((tk) => chip(tk, lang)) : [el("p", { className: "muted" }, t("week_no_tasks"))];
  return el("section", { className: "week-col" }, el("div", { className: "stack-sm" }, el("h2", {}, `${formatShortDate(w.start, lang)}${hh}`),
    el("span", { className: "caps num" }, t("week_cap_used", { used, cap })), renderTickMeter(used, cap)), ...body);
}

/** @param {S} st @param {(n: number) => void} onT */
const stepper = (st, onT) => {
  const n = Number(st.technicians || 1), b = (/** @type {string} */ k, /** @type {boolean} */ dis, /** @type {number} */ d, /** @type {string} */ txt) =>
    el("button", { type: "button", "aria-label": t(k), disabled: dis, onClick: () => onT(Math.min(20, Math.max(1, n + d))) }, txt);
  return el("div", { className: "row" }, el("span", { className: "caps" }, t("week_techs")), el("div", { className: "stepper" }, b("tech_dec", n <= 1, -1, "−"), el("span", { className: "num" }, `${n}`), b("tech_inc", n >= 20, 1, "+")));
};

/** @param {S} plan @param {string} lang @returns {HTMLElement[]} */
function boardCols(plan, lang) {
  /** @type {HTMLElement[]} */
  const cols = [];
  if (plan.immediate?.length) cols.push(el("section", { className: "week-col", dataset: { kind: "now" } }, el("div", { className: "row" }, icon("alert", 18), el("h2", {}, t("week_now"))), ...plan.immediate.map((tk) => chip(tk, lang))));
  for (const w of plan.windows || []) cols.push(winCol(w, lang));
  if (plan.unplaced?.length) cols.push(el("section", { className: "week-col", dataset: { kind: "unplaced" } }, el("h2", {}, t("week_needs_slot")),
    ...plan.unplaced.map((u) => chip(u.task, lang, t(u.reason === "after_deadline" ? "reason_after_deadline" : "reason_no_capacity", { extra: u.extra_hours_needed })))));
  return cols;
}

/** @param {S} st @param {S | null} plan @param {{ onTechChange: (n: number) => void, onRetry: () => void }} acts */
export function renderWeekView(st, plan, acts) {
  const lang = getActiveLang(), head = el("div", { className: "page-head" }, el("h1", {}, t("week_title")), stepper(st, acts.onTechChange));
  if (!plan || plan.error) return el("section", { className: "stack" }, head, plan ? renderLoadError(plan, acts.onRetry) : el("div", { className: "skeleton" }));
  const cols = boardCols(plan, lang);
  return el("section", { className: "stack" }, head, el("div", { className: "week-board", role: "region", "aria-label": t("week_board_aria") }, ...cols));
}
