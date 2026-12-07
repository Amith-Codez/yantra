// @ts-check
/** Machine, Window, and CSV import sections for Settings. */
/** @typedef {Record<string, any>} S */
import { confirmAction } from "../components/bottom-sheet.js";
import { showToast } from "../components/toast.js";
import { el, field, targetVal } from "../dom.js";
import { t } from "../i18n.js";
import { isValidLimits, parseReadingsCsv } from "../plausibility.js";

/** @param {S} fs @param {(m: S) => void} onSave */
function submitMachine(fs, onSave) {
  if (!fs.name.trim()) return;
  let custom_limits = null;
  if (fs.ab && fs.bc && fs.cd) {
    const [ab, bc, cd] = [Number(fs.ab), Number(fs.bc), Number(fs.cd)];
    if (!isValidLimits(ab, bc, cd)) { showToast(t("err_generic")); return; }
    custom_limits = { ab, bc, cd };
  }
  onSave({ id: `m-${Date.now()}`, name: fs.name.trim(), machine_class: fs.machine_class, rated_current_a: Math.max(1, Number(fs.rated_current_a) || 10),
    criticality: { bottleneck: false, has_standby: true, downtime_cost_per_hour: Number(fs.cost) || 0 }, custom_limits });
}

/** @param {string} lang @param {S[]} cls @param {(m: S) => void} onSave */
function addMachineForm(lang, cls, onSave) {
  const fs = { name: "", machine_class: cls[0]?.id || "medium_rigid", rated_current_a: 15, cost: 3000, ab: "", bc: "", cd: "" };
  const sel = el("select", { id: "add-m-cls", onChange: (/** @type {Event} */ e) => { fs.machine_class = targetVal(e); } },
    ...cls.map((c) => el("option", { value: c.id }, c.label?.[lang] || c.label?.en || c.id)));
  return el("form", { className: "card stack", onSubmit: (/** @type {Event} */ e) => { e.preventDefault(); submitMachine(fs, onSave); } },
    el("h2", {}, t("add_machine")),
    el("div", { className: "grid-2" }, field("add-m-name", t("machine_name"), "text", "", (v) => { fs.name = v; }),
      el("div", {}, el("label", { for: "add-m-cls" }, t("machine_class")), sel),
      field("add-m-amp", t("rated_current"), "number", "15", (v) => { fs.rated_current_a = Number(v); }),
      field("add-m-cost", t("downtime_cost"), "number", "3000", (v) => { fs.cost = Number(v); })),
    el("div", { className: "grid-2" }, field("add-m-ab", t("oem_ab"), "number", "", (v) => { fs.ab = v; }),
      field("add-m-bc", t("oem_bc"), "number", "", (v) => { fs.bc = v; }), field("add-m-cd", t("oem_cd"), "number", "", (v) => { fs.cd = v; })),
    el("button", { type: "submit", className: "btn-accent" }, `➕ ${t("add_machine")}`));
}

/** @param {S} state @param {S[]} cls @param {S} actions */
export function buildMachinesSection(state, cls, actions) {
  const rows = state.machines.map((/** @type {S} */ m) => el("div", { className: "card row-between" },
    el("div", {}, el("strong", {}, m.name), el("div", { className: "muted" }, `${m.machine_class} · ${m.rated_current_a} A`)),
    el("button", { type: "button", className: "btn-danger", onClick: async () => {
      if (await confirmAction(t("confirm_delete_title"), t("confirm_delete_body", { name: m.name }), t("delete_btn"))) actions.onDeleteMachine(m.id);
    } }, `🗑️ ${t("delete_btn")}`)));
  return el("section", { className: "stack" }, el("h2", {}, t("settings_machines")), ...rows, addMachineForm(state.lang, cls, actions.onSaveMachine));
}

/** @param {S} state @param {(rows: Array<{ machineId: string, reading: Record<string, unknown> }>) => void} onImportRows */
export function buildCsvSection(state, onImportRows) {
  const slot = el("div", { className: "stack" }), ta = /** @type {HTMLTextAreaElement} */ (el("textarea", { id: "csv-input", rows: "4" }));
  const fileInp = el("input", { id: "csv-file", type: "file", accept: ".csv,text/csv", onChange: (/** @type {Event} */ ev) => {
    const f = /** @type {HTMLInputElement} */ (ev.target).files?.[0];
    if (!f) return;
    const rd = new FileReader(); rd.onload = () => { ta.value = String(rd.result || ""); }; rd.readAsText(f);
  } });
  const run = () => {
    const { imported, errors } = parseReadingsCsv(ta.value, state.machines);
    if (imported.length) onImportRows(imported);
    slot.replaceChildren(el("div", { className: "hint-box" }, t("csv_summary", { ok: imported.length, bad: errors.length })), ...errors.map((e) => el("div", { className: "error-box" }, e)));
  };
  return el("section", { className: "card stack" }, el("h2", {}, t("csv_title")), el("p", { className: "muted" }, t("csv_help")),
    el("label", { for: "csv-file" }, "CSV File"), fileInp, el("label", { for: "csv-input" }, "CSV"), ta,
    el("button", { type: "button", className: "btn-primary", onClick: run }, `📥 ${t("csv_import_btn")}`), slot);
}
