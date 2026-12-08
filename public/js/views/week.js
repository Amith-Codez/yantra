// @ts-check
/** This Week planner: progress at a glance, free time slots, then a To do / In progress / Done board. */
/** @typedef {Record<string, any>} S */
import { boardSummary, buildBoard, planJobs } from "../board.js";
import { renderJobBoard } from "../components/job-board.js";
import { renderLoadError } from "../components/load-error.js";
import { renderTickMeter } from "../components/sparks.js";
import { el } from "../dom.js";
import { formatShortDate } from "../format.js";
import { getActiveLang, t } from "../i18n.js";
import { icon } from "../icons.js";

/** @param {S} st @param {(n: number) => void} onT */
const stepper = (st, onT) => {
  const n = Number(st.technicians || 1), b = (/** @type {string} */ k, /** @type {boolean} */ dis, /** @type {number} */ d, /** @type {string} */ txt) =>
    el("button", { type: "button", "aria-label": t(k), disabled: dis, onClick: () => onT(Math.min(20, Math.max(1, n + d))) }, txt);
  return el("div", { className: "row" }, el("span", { className: "caps" }, t("week_techs")), el("div", { className: "stepper" }, b("tech_dec", n <= 1, -1, "−"), el("span", { className: "num" }, `${n}`), b("tech_inc", n >= 20, 1, "+")));
};

/** Big "3 of 8 jobs done" with a bar: the one number a supervisor wants first. @param {S} sum */
function progressCard(sum) {
  const bar = el("div", { className: "board-bar", role: "progressbar", "aria-valuemin": "0", "aria-valuemax": "100", "aria-valuenow": String(sum.pct), "aria-label": t("board_progress", { done: sum.done, total: sum.total }) }, el("span", {}));
  /** @type {HTMLElement} */ (bar.firstChild).style.width = `${sum.pct}%`;
  const all = sum.total > 0 && sum.done === sum.total;
  return el("section", { className: "card board-progress", dataset: { all: String(all) } },
    el("div", { className: "row-between" }, el("strong", { className: "board-big num" }, t("board_progress", { done: sum.done, total: sum.total })),
      el("span", { className: "muted num" }, all ? t("board_all_done") : t("board_left", { h: sum.hoursLeft }))),
    bar, el("p", { className: "muted board-help" }, icon("chevron", 14), t("board_help")));
}

/** @param {S} w @param {string} lang */
function slotChip(w, lang) {
  const cap = Number(w.capacity_hours || 0), used = Number(w.used_hours || 0), d = new Date(w.start);
  const hh = Number.isNaN(d.getTime()) ? "" : ` · ${d.toISOString().slice(11, 16)}`;
  return el("li", { className: "slot-chip" }, el("strong", {}, `${formatShortDate(w.start, lang)}${hh}`), el("span", { className: "caps num" }, t("week_cap_used", { used, cap })), renderTickMeter(used, cap));
}

/** @param {S} plan @param {string} lang */
function slotStrip(plan, lang) {
  const ws = plan.windows || [];
  const body = ws.length ? el("ul", { className: "slot-list" }, ...ws.map((w) => slotChip(w, lang)))
    : el("p", { className: "muted" }, t("board_no_slots"), " ", el("a", { href: "#/settings" }, t("board_add_slot")));
  return el("section", { className: "board-slots", "aria-labelledby": "slots-h" }, el("h2", { className: "board-h", id: "slots-h" }, t("board_slots")), body);
}

/** @param {S} st @param {S | null} plan @param {{ onTechChange: (n: number) => void, onRetry: () => void, onJobStatus: (key: string, col: string) => void }} acts */
export function renderWeekView(st, plan, acts) {
  const lang = getActiveLang(), head = el("div", { className: "page-head" }, el("h1", {}, t("week_title")), stepper(st, acts.onTechChange));
  if (!plan || plan.error) return el("section", { className: "stack" }, head, plan ? renderLoadError(plan, acts.onRetry) : el("div", { className: "skeleton" }));
  const cols = buildBoard(planJobs(plan), st.jobs || {});
  return el("section", { className: "stack week-page" }, head, progressCard(boardSummary(cols)), renderJobBoard(cols, lang, acts.onJobStatus), slotStrip(plan, lang));
}
