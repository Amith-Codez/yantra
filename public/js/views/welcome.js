// @ts-check
/** Control Room Welcome view: vertically centered hero & 3-step guide. */
/** @typedef {Record<string, any>} S */
import { el, svgEl } from "../dom.js";
import { t } from "../i18n.js";
import { icon } from "../icons.js";

function gaugeIllo() {
  const arc = (/** @type {string} */ s, /** @type {string} */ d, /** @type {number} */ o) =>
    svgEl("circle", { cx: 120, cy: 120, r: 88, fill: "none", stroke: s, "stroke-width": 14, "stroke-dasharray": d, "stroke-dashoffset": o, "stroke-linecap": "round", transform: "rotate(-135 120 120)" });
  const n = svgEl("text", { x: 120, y: 122, "text-anchor": "middle", fill: "var(--text)", "font-size": 40, "font-weight": 700 }); n.textContent = "86";
  const l = svgEl("text", { x: 120, y: 146, "text-anchor": "middle", fill: "var(--muted)", "font-size": 12, "font-weight": 600 }); l.textContent = "RMS · ISO";
  return el("div", { className: "card row welcome-illo", "aria-hidden": "true" }, svgEl("svg", { viewBox: "0 0 240 220", width: 240, height: 220, className: "welcome-gauge" },
    svgEl("circle", { cx: 120, cy: 120, r: 88, fill: "none", stroke: "var(--surface-2)", "stroke-width": 14 }),
    arc("var(--healthy)", "210 553", 0), arc("var(--accent)", "95 553", -225), arc("var(--stop)", "50 553", -335), n, l));
}

/** @param {S} st @param {{ onLang: (l: string) => void, onLoadSample: () => void, onAddOwn: () => void }} acts */
export function renderWelcomeView(st, acts) {
  const langs = [["en", "English"], ["hi", "हिंदी"], ["mr", "मराठी"]].map(([id, lbl]) =>
    el("button", { type: "button", className: st.lang === id ? "btn-accent" : "btn-ghost", "aria-pressed": st.lang === id ? "true" : "false", onClick: () => acts.onLang(id) }, lbl));
  const steps = [["1", "check", "welcome_step_1"], ["2", "gauge", "welcome_step_2"], ["3", "week", "welcome_step_3"]].map(([n, ic, k]) =>
    el("div", { className: "card card-compact stack-sm" }, el("div", { className: "row" }, el("span", { className: "caps num" }, `0${n}`), icon(ic, 16)),
      el("strong", {}, t(k)), el("p", { className: "muted" }, t(`${k}_desc`))));
  const left = el("div", { className: "stack welcome-hero" },
    el("div", { className: "row" }, el("img", { src: "/icons/icon.svg", alt: "", width: 32, height: 32 }), el("span", { className: "caps" }, t("app_name"))),
    el("h1", {}, t("welcome_head_pre"), el("span", { className: "hero-hl" }, t("welcome_head_hl"))), el("p", { className: "muted" }, t("welcome_sub")),
    el("div", { className: "chip-row" }, ...["welcome_chip_1", "welcome_chip_2", "welcome_chip_3"].map((k) => el("span", { className: "chip" }, t(k)))),
    el("div", { className: "stack-sm" }, el("span", { className: "caps" }, t("welcome_lang")), el("div", { className: "row" }, ...langs)),
    el("div", { className: "row" }, el("button", { type: "button", className: "btn-accent btn-lg", onClick: acts.onLoadSample }, icon("play", 18), t("welcome_sample")),
      el("button", { type: "button", className: "btn btn-lg", onClick: acts.onAddOwn }, icon("plus", 18), t("welcome_add"))));
  return el("section", { className: "welcome-shell stack" }, el("div", { className: "welcome-grid" }, left, gaugeIllo()), el("div", { className: "step-strip" }, ...steps));
}
