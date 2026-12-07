// @ts-check
/** Check a machine bottom-sheet view. */
/** @typedef {Record<string, any>} S */
import { postParseVoice } from "../api.js";
import { closeSheet, openSheet } from "../components/bottom-sheet.js";
import { renderSegmented } from "../components/segmented.js";
import { showToast } from "../components/toast.js";
import { el, targetVal } from "../dom.js";
import { t } from "../i18n.js";
import { buildMeterPanel, buildQuickPanel, buildSpeakPanel } from "./_check_panels.js";

/** @param {S} d @param {S} res */
function applyMeter(d, res) {
  for (const k of ["vibration_rms", "bearing_temp_c", "current_a"]) {
    if (res[k] !== null && res[k] !== undefined) { d.meter[k] = res[k]; d.mode = "meter"; }
  }
}

/** @param {S} d @param {S} res */
function applyQc(d, res) {
  let has = false;
  for (const k of ["sound", "heat", "shaking"]) if (res[k]) { d.qc[k] = res[k]; has = true; }
  if (res.leak_or_smell !== null && res.leak_or_smell !== undefined) { d.qc.leak_or_smell = Boolean(res.leak_or_smell); has = true; }
  if (has && d.mode === "speak") d.mode = "quick";
}

/** @param {S} d @param {S} res @param {S[]} machines */
function applyVoice(d, res, machines) {
  const tgt = (res.machine_name || "").toLowerCase();
  const m = tgt ? machines.find((x) => x.name.toLowerCase() === tgt) : null;
  if (m) d.machineId = m.id;
  applyMeter(d, res);
  applyQc(d, res);
  if (res.breakdown) d.breakdown = true;
}

/** @param {S} d @param {boolean} brk */
function buildPayload(d, brk) {
  const ts = new Date().toISOString();
  if (brk || d.breakdown) return { timestamp: ts, mode: "breakdown", breakdown: true, note: d.note };
  if (d.mode === "meter") return { timestamp: ts, mode: "meter", ...d.meter, breakdown: false, note: d.note };
  return { timestamp: ts, mode: "quick_check", quick_check: { ...d.qc }, breakdown: false, note: d.note };
}

/** @param {S} state @param {S} d @param {{ notice: HTMLElement, slot: HTMLElement, renderMode: () => void, onSubmit: (b: boolean) => void }} ctx */
function buildSheetBody(state, d, ctx) {
  const sel = el("select", { id: "chk-machine", onChange: (/** @type {Event} */ e) => { d.machineId = targetVal(e); } },
    ...state.machines.map((/** @type {S} */ m) => el("option", { value: m.id, selected: m.id === d.machineId }, m.name)));
  const seg = renderSegmented([{ id: "quick", label: `🖐️ ${t("mode_quick")}` }, { id: "meter", label: `📏 ${t("mode_meter")}` }, { id: "speak", label: `🎤 ${t("mode_speak")}` }],
    d.mode, (id) => { d.mode = id; ctx.renderMode(); });
  const noteInp = el("input", { id: "chk-note", type: "text", maxlength: "300", value: d.note, onInput: (/** @type {Event} */ e) => { d.note = targetVal(e); } });
  const btns = el("div", { className: "grid-2" },
    el("button", { type: "button", className: "btn-danger", onClick: () => ctx.onSubmit(true) }, `⛔ ${t("breakdown_btn")}`),
    el("button", { type: "button", className: "btn-accent", onClick: () => ctx.onSubmit(false) }, `💾 ${t("save_btn")}`));
  return [el("div", {}, el("label", { for: "chk-machine" }, t("select_machine")), sel), seg, ctx.notice, ctx.slot, el("div", {}, el("label", { for: "chk-note" }, t("note_label")), noteInp), btns];
}

/** @param {S} state @param {string | undefined} initialId @param {(mId: string, r: S) => Promise<void>} onSave */
export function openCheckSheet(state, initialId, onSave) {
  if (!state.machines.length) return;
  const d = { machineId: initialId || state.machines[0].id, mode: "quick", speakText: "", note: "", breakdown: false,
    qc: { sound: "normal", heat: "cool", shaking: "normal", leak_or_smell: false },
    meter: { vibration_rms: null, bearing_temp_c: null, ambient_temp_c: 32, current_a: null, hours_since_service: null } };
  const body = el("div", { className: "stack" }), notice = el("div", { className: "hint-box", hidden: true }, t("speak_confirm_hint")), slot = el("div", {});
  const handleVoice = async (/** @type {string} */ txt) => {
    if (!txt.trim()) return;
    try { applyVoice(d, await postParseVoice(txt, state.lang, state.machines.map((/** @type {S} */ m) => m.name)), state.machines); notice.hidden = false; redraw(); }
    catch { showToast(t("err_network")); }
  };
  const renderMode = () => slot.replaceChildren(d.mode === "meter" ? buildMeterPanel(d) : d.mode === "speak" ? buildSpeakPanel(d, state.lang, handleVoice) : buildQuickPanel(d));
  const onSubmit = async (/** @type {boolean} */ brk) => { await onSave(d.machineId, buildPayload(d, brk)); closeSheet(); };
  const redraw = () => { renderMode(); body.replaceChildren(...buildSheetBody(state, d, { notice, slot, renderMode, onSubmit })); };
  redraw(); openSheet(t("check_title"), body);
}
