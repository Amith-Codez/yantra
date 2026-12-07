// @ts-check
/** Priority machine verdict card component. */
/** @typedef {Record<string, any>} S */
import { el } from "../dom.js";
import { formatTrendSummary, formatVerdict } from "../format.js";
import { t } from "../i18n.js";

/** @param {S} a */
export function buildWhyDetails(a) {
  const ul = el("ul", { className: "stack" }, ...(a.why || []).map((/** @type {string} */ line) => el("li", {}, line)));
  if (a.hint) ul.append(el("li", { className: "muted" }, a.hint));
  return el("details", {}, el("summary", {}, t("why_summary")), ul);
}

/** @param {S | null} a */
function buildBadges(a) {
  const box = el("div", { className: "stack" });
  if (!a) return box;
  if (a.confidence === "low") box.append(el("div", { className: "hint-box" }, t("low_conf_badge")));
  if (a.baseline?.changed_from_baseline) box.append(el("div", { className: "hint-box" }, t("normal_changed", { delta: Math.round((a.baseline.vibration_delta || 0) * 10) / 10 })));
  return box;
}

/** @param {S} m @param {S | null} a @param {{ onCheck: (id: string) => void }} actions */
export function renderVerdictCard(m, a, actions) {
  const v = a?.verdict || "HEALTHY";
  return el("article", { className: "card verdict-card card-press stagger-card", dataset: { verdict: v } },
    el("div", { className: "row-between" }, el("h2", {}, m.name), el("span", { className: "verdict-pill", dataset: { verdict: v } }, formatVerdict(v, t))),
    el("div", { className: "row-between" },
      el("div", {}, el("div", { className: "muted" }, t("health_label")), el("div", { className: "big-score" }, a ? `${a.health}` : "—")),
      el("div", { className: "muted" }, a ? formatTrendSummary(a.trend, t) : t("trend_need_more"))),
    buildBadges(a), a ? buildWhyDetails(a) : null,
    el("div", { className: "row" },
      el("button", { type: "button", className: "btn-accent", onClick: () => actions.onCheck(m.id) }, `🩺 ${t("nav_check")}`),
      el("a", { href: `#/machine/${m.id}`, className: "btn" }, `📈 ${t("view_details")}`),
      el("a", { href: `#/workorder/${m.id}`, className: "btn" }, `📋 ${t("view_workorder")}`)));
}
