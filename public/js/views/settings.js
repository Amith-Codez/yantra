// @ts-check
/** Factory Settings view. */
/** @typedef {Record<string, any>} S */
import { confirmAction } from "../components/bottom-sheet.js";
import { el, field, targetVal } from "../dom.js";
import { t } from "../i18n.js";
import { buildCsvSection, buildMachinesSection } from "./_settings_sections.js";

/** @param {S} state @param {S} actions */
function buildWindowsSection(state, actions) {
  let label = "Sunday Morning", start = "", hours = 4;
  const rows = state.windows.map((/** @type {S} */ w) => el("div", { className: "row-between card" },
    el("span", {}, `${w.label} · ${w.hours} h`), el("button", { type: "button", className: "btn-ghost", onClick: () => actions.onRemoveWindow(w.id) }, t("delete_btn"))));
  return el("section", { className: "card stack" }, el("h2", {}, t("settings_windows")),
    field("set-tech", t("week_techs"), "number", String(state.technicians), (v) => actions.onTechChange(Math.min(20, Math.max(1, Number(v || 1))))),
    ...rows,
    el("div", { className: "grid-2" }, field("win-lbl", t("win_label"), "text", label, (v) => { label = v; }),
      field("win-start", t("win_start"), "datetime-local", "", (v) => { start = v; }), field("win-hrs", t("win_hours"), "number", "4", (v) => { hours = Number(v || 2); })),
    el("button", { type: "button", onClick: () => { if (start) actions.onAddWindow({ id: `w-${Date.now()}`, label, start: new Date(start).toISOString(), hours }); } }, `➕ ${t("add_window")}`));
}

/** @param {S} state @param {S} actions */
function buildPrefsCard(state, actions) {
  const langSel = el("select", { id: "set-lang", onChange: (/** @type {Event} */ e) => actions.onLang(targetVal(e)) },
    el("option", { value: "en", selected: state.lang === "en" }, "English"), el("option", { value: "hi", selected: state.lang === "hi" }, "हिंदी"), el("option", { value: "mr", selected: state.lang === "mr" }, "मराठी"));
  const themeBtn = el("button", { type: "button", onClick: () => actions.onTheme(state.theme === "dark" ? "light" : "dark") }, state.theme === "dark" ? `☀️ ${t("theme_light")}` : `🌙 ${t("theme_dark")}`);
  return el("div", { className: "card grid-2" }, el("div", {}, el("label", { for: "set-lang" }, t("settings_lang")), langSel), el("div", {}, el("label", {}, t("settings_theme")), themeBtn));
}

/** @param {S} state @param {() => void} onReset */
function buildDataCard(state, onReset) {
  const exp = el("button", { type: "button", onClick: () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(state, null, 2)], { type: "application/json" }));
    el("a", { href: url, download: "yantra-backup.json" }).click(); URL.revokeObjectURL(url);
  } }, `📤 ${t("export_json")}`);
  const rst = el("button", { type: "button", className: "btn-danger",
    onClick: async () => { if (await confirmAction(t("confirm_reset_title"), t("confirm_reset_body"), t("reset_app"))) onReset(); } }, `⚠️ ${t("reset_app")}`);
  return el("div", { className: "card row-between" }, exp, rst);
}

/** @param {S} state @param {S[]} classes @param {S} actions */
export function renderSettingsView(state, classes, actions) {
  return el("section", { className: "stack" }, el("h1", {}, t("settings_title")), buildPrefsCard(state, actions),
    buildMachinesSection(state, classes, actions), buildWindowsSection(state, actions),
    buildCsvSection(state, actions.onImportRows), buildDataCard(state, actions.onReset));
}
