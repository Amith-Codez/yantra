// @ts-check
/** Accessible SVG vibration trend chart and table alternative. */
/** @typedef {Record<string, any>} S */
import { el, svgEl } from "../dom.js";
import { formatNum, formatShortDate } from "../format.js";
import { getActiveLang, t } from "../i18n.js";

const [W, H, PL, PR, PT, PB] = [560, 200, 38, 14, 14, 26];

/** @param {SVGElement} svg @param {{ ab: number, bc: number, cd: number }} b @param {number} maxY @param {(v: number) => number} toY */
function appendZoneBands(svg, b, maxY, toY) {
  const pw = W - PL - PR;
  for (const [cls, top, bot] of /** @type {Array<[string, number, number]>} */ ([["band-d", maxY, b.cd], ["band-c", b.cd, b.bc], ["band-b", b.bc, b.ab], ["band-a", b.ab, 0]])) {
    const [y1, y2] = [toY(Math.min(maxY, top)), toY(Math.max(0, bot))];
    if (y2 > y1) svg.append(svgEl("rect", { x: PL, y: y1, width: pw, height: y2 - y1, class: cls }));
  }
  for (const val of [b.ab, b.bc, b.cd]) {
    const y = toY(val); svg.append(svgEl("line", { x1: PL, x2: W - PR, y1: y, y2: y, class: "chart-axis" }));
    const lbl = svgEl("text", { x: 4, y: y + 4, class: "chart-label" }); lbl.textContent = String(val); svg.append(lbl);
  }
}

/** @param {SVGElement} svg @param {S[]} meter @param {(v: number) => number} toY */
function plotSeries(svg, meter, toY) {
  if (!meter.length) return;
  const pw = W - PL - PR, step = meter.length > 1 ? pw / (meter.length - 1) : 0;
  const pts = meter.map((r, i) => ({ x: meter.length > 1 ? PL + i * step : PL + pw / 2, y: toY(Number(r.vibration_rms)) }));
  svg.append(svgEl("path", { d: pts.map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" "), class: "trend-line" }));
  for (const p of pts) svg.append(svgEl("circle", { cx: p.x.toFixed(1), cy: p.y.toFixed(1), r: 4.5, class: "trend-dot" }));
}

/** @param {S[]} readings @param {{ ab: number, bc: number, cd: number }} bounds */
export function renderTrendChart(readings, bounds) {
  const meter = readings.filter((r) => r.mode === "meter" && r.vibration_rms !== null && r.vibration_rms !== undefined);
  const maxVib = Math.max(bounds.cd * 1.25, ...meter.map((r) => Number(r.vibration_rms || 0)), 1), ph = H - PT - PB;
  const toY = (/** @type {number} */ v) => PT + ph - (Math.min(maxVib, Math.max(0, v)) / maxVib) * ph;
  const titleEl = svgEl("title", {}); titleEl.textContent = t("detail_chart_title");
  const svg = svgEl("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", class: "trend-svg" }, titleEl);
  appendZoneBands(svg, bounds, maxVib, toY); plotSeries(svg, meter, toY);
  const cap = `${t("detail_chart_title")} — A < ${bounds.ab} ≤ B < ${bounds.bc} ≤ C < ${bounds.cd} ≤ D`;
  return el("figure", { className: "stack" }, el("div", { className: "chart-wrap" }, svg), el("figcaption", { className: "muted" }, cap));
}

/** @param {S[]} readings */
export function renderReadingsTable(readings) {
  const lang = getActiveLang();
  const thead = el("thead", {}, el("tr", {}, ...["col_date", "col_mode", "col_vib", "col_temp", "col_current", "col_hours"].map((c) => el("th", { scope: "col" }, t(c)))));
  const tbody = el("tbody", {}, ...[...readings].reverse().map((r) => {
    const temp = r.bearing_temp_c !== null && r.bearing_temp_c !== undefined ? `${formatNum(r.bearing_temp_c, 0)} / ${formatNum(r.ambient_temp_c, 0)} °C` : "—";
    return el("tr", {}, el("td", {}, formatShortDate(r.timestamp, lang)), el("td", {}, r.mode),
      el("td", {}, formatNum(r.vibration_rms, 2)), el("td", {}, temp), el("td", {}, formatNum(r.current_a, 1)), el("td", {}, formatNum(r.hours_since_service, 0)));
  }));
  return el("div", { className: "chart-wrap" }, el("table", { className: "data-table" }, el("caption", { className: "visually-hidden" }, t("detail_history_title")), thead, tbody));
}
