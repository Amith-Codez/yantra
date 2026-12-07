// @ts-check
/** First-run welcome screen. */
/** @typedef {Record<string, any>} S */
import { el } from "../dom.js";
import { t } from "../i18n.js";

/** @param {S} state @param {{ onLang: (l: string) => void, onLoadSample: () => void, onAddOwn: () => void }} actions */
export function renderWelcomeView(state, actions) {
  const langs = [["en", "English"], ["hi", "हिंदी"], ["mr", "मराठी"]].map(([id, lbl]) =>
    el("button", { type: "button", className: state.lang === id ? "btn-primary" : "", "aria-pressed": state.lang === id ? "true" : "false", onClick: () => actions.onLang(id) }, lbl));
  return el("section", { className: "stack" }, el("div", { className: "card stack" },
    el("h1", {}, t("welcome_title")), el("p", { className: "muted" }, t("welcome_sub")),
    el("div", { className: "stack" }, el("strong", {}, t("welcome_lang")), el("div", { className: "row" }, ...langs)),
    el("div", { className: "grid-2" },
      el("button", { type: "button", className: "btn-accent", onClick: actions.onLoadSample }, `🏭 ${t("welcome_sample")}`),
      el("button", { type: "button", className: "btn-primary", onClick: actions.onAddOwn }, `➕ ${t("welcome_add")}`))));
}
