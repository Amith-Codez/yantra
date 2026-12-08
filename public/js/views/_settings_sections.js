// @ts-check
/** Machine table/editor & CSV import sections. */
/** @typedef {Record<string, any>} S */
import { confirmAction } from "../components/bottom-sheet.js";
import { showToast } from "../components/toast.js";
import { el, field, targetVal } from "../dom.js";
import { t } from "../i18n.js";
import { icon } from "../icons.js";
import { isValidLimits, parseReadingsCsv } from "../plausibility.js";

/** @type {S | null} */
let edit = null;
/** @param {S[]} cls @param {string} id @param {string} lang */
const clsName = (cls, id, lang) => { const c = cls.find((x) => x.id === id); return c?.label?.[lang] || c?.label?.en || id; };
const lim = (/** @type {S | undefined} */ l, /** @type {string} */ k) => (l && l[k] ? String(l[k]) : "");
const parseLim = (/** @type {S} */ fs) => (!fs.ab || !fs.bc || !fs.cd ? null : isValidLimits(Number(fs.ab), Number(fs.bc), Number(fs.cd)) ? { ab: Number(fs.ab), bc: Number(fs.bc), cd: Number(fs.cd) } : (showToast(t("err_generic")), "bad"));
const gBtn = (/** @type {string} */ cls, /** @type {string} */ aria, /** @type {string} */ ic, /** @type {() => void} */ fn) => el("button", { type: "button", className: `${cls} btn-icon`, "aria-label": aria, onClick: fn }, icon(ic, 16));

/** @param {S} fs @param {(m: S) => void} onSave */
function submitM(fs, onSave) {
  if (!fs.name.trim()) return;
  const custom_limits = parseLim(fs);
  if (custom_limits === "bad") return;
  const base = edit || { id: `m-${Date.now()}`, criticality: { bottleneck: false, has_standby: true, downtime_cost_per_hour: 0 } };
  edit = null;
  onSave({ ...base, name: fs.name.trim(), machine_class: fs.machine_class, rated_current_a: Math.max(1, Number(fs.rated_current_a) || 10),
    criticality: { ...base.criticality, downtime_cost_per_hour: Number(fs.cost) || 0 }, custom_limits });
}

/** @param {S | null} cur @param {S[]} cls */
function formState(cur, cls) {
  const c = { name: "", machine_class: cls[0]?.id || "medium_rigid", rated_current_a: 15, criticality: { downtime_cost_per_hour: 3000 }, ...cur }, l = c.custom_limits;
  return { name: c.name, machine_class: c.machine_class, rated_current_a: c.rated_current_a, cost: c.criticality.downtime_cost_per_hour, ab: lim(l, "ab"), bc: lim(l, "bc"), cd: lim(l, "cd") };
}

/** @param {string} lang @param {S[]} cls @param {(m: S) => void} onSave @param {() => void} onCancel */
function mForm(lang, cls, onSave, onCancel) {
  const cur = edit, fs = formState(cur, cls);
  const f = (/** @type {string} */ id, /** @type {string} */ k, /** @type {string} */ tp, /** @type {any} */ v, /** @type {(x: string) => void} */ cb) => field(id, t(k), tp, String(v), cb);
  const sel = el("select", { id: "add-m-cls", onChange: (/** @type {Event} */ e) => { fs.machine_class = targetVal(e); } },
    ...cls.map((c) => el("option", { value: c.id, selected: c.id === fs.machine_class }, c.label?.[lang] || c.label?.en || c.id)));
  const cancel = cur ? el("button", { type: "button", className: "btn-ghost", onClick: () => { edit = null; onCancel(); } }, t("cancel_edit")) : null;
  return el("form", { className: "card card-compact stack", onSubmit: (/** @type {Event} */ e) => { e.preventDefault(); submitM(fs, onSave); } },
    el("h2", {}, cur ? `${t("edit_btn")}: ${cur.name}` : t("add_machine")),
    el("div", { className: "grid-2" }, f("add-m-name", "machine_name", "text", fs.name, (v) => { fs.name = v; }),
      el("div", {}, el("label", { for: "add-m-cls" }, t("machine_class")), sel),
      f("add-m-amp", "rated_current", "number", fs.rated_current_a, (v) => { fs.rated_current_a = Number(v); }),
      f("add-m-cost", "downtime_cost", "number", fs.cost, (v) => { fs.cost = Number(v); })),
    el("div", { className: "grid-2" }, ...["ab", "bc", "cd"].map((k) => f(`add-m-${k}`, `oem_${k}`, "number", fs[k], (v) => { fs[k] = v; }))),
    el("div", { className: "row" }, el("button", { type: "submit", className: "btn-accent" }, icon("plus", 16), cur ? t("update_machine") : t("add_machine")), cancel));
}

/** @param {S} st @param {S[]} cls @param {S} acts */
export function buildMachinesSection(st, cls, acts) {
  const rows = st.machines.map((m) => el("tr", {}, el("td", {}, el("strong", {}, m.name)), el("td", { className: "muted" }, clsName(cls, m.machine_class, st.lang)), el("td", { className: "num" }, `${m.rated_current_a} A`),
    el("td", {}, el("div", { className: "row" },
      gBtn("btn-ghost", `${t("edit_btn")} ${m.name}`, "edit", () => { edit = m; acts.onRefresh(); }),
      gBtn("btn-ghost btn-del", `${t("delete_btn")} ${m.name}`, "trash", async () => { if (await confirmAction(t("confirm_delete_title"), t("confirm_delete_body", { name: m.name }), t("delete_btn"))) acts.onDeleteMachine(m.id); })))));
  return el("div", { className: "stack" }, el("div", { className: "chart-wrap list-defer" }, el("table", { className: "data-table m-table" },
    el("thead", {}, el("tr", {}, ...["machine_name", "machine_class", "rated_current"].map((k) => el("th", {}, t(k))), el("th", {}))), el("tbody", {}, ...rows))),
  mForm(st.lang, cls, acts.onSaveMachine, acts.onRefresh));
}

/** @param {S} st @param {(rows: Array<{ machineId: string, reading: Record<string, unknown> }>) => void} onImp */
export function buildCsvSection(st, onImp) {
  const slot = el("div", { className: "stack-sm" }), ta = /** @type {HTMLTextAreaElement} */ (el("textarea", { id: "csv-input", rows: "4" }));
  const file = el("input", { id: "csv-file", type: "file", accept: ".csv,text/csv", onChange: (/** @type {Event} */ ev) => {
    const f = /** @type {HTMLInputElement} */ (ev.target).files?.[0];
    if (!f) return; const rd = new FileReader(); rd.onload = () => { ta.value = String(rd.result || ""); }; rd.readAsText(f);
  } });
  const run = () => {
    const { imported, errors } = parseReadingsCsv(ta.value, st.machines);
    if (imported.length) onImp(imported);
    slot.replaceChildren(el("div", { className: "hint-box" }, t("csv_summary", { ok: imported.length, bad: errors.length })), ...errors.map((e) => el("div", { className: "error-box" }, e)));
  };
  return el("section", { className: "card card-compact stack" }, el("h2", {}, t("csv_title")), el("p", { className: "muted" }, t("csv_help")),
    el("label", { for: "csv-file" }, t("csv_file_label")), file, el("label", { for: "csv-input" }, t("csv_text_label")), ta, el("button", { type: "button", className: "btn-accent", onClick: run }, t("csv_import_btn")), slot);
}
