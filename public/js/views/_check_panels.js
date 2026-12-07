// @ts-check
/** Quick Check, Meter, and Speak sub-panels for Check sheet. */
/** @typedef {Record<string, any>} S */
import { el, targetVal } from "../dom.js";
import { t } from "../i18n.js";
import { checkPlausibility } from "../plausibility.js";
import { isSpeechInSupported, startListening } from "../voice.js";

/** @param {string} n @param {string} leg @param {Array<[string, string, string]>} opts @param {string} cur @param {(v: string) => void} onSel */
function radioGroup(n, leg, opts, cur, onSel) {
  return el("fieldset", {}, el("legend", {}, leg), el("div", { className: "qc-grid" }, ...opts.map(([v, ic, lbl]) => {
    const id = `qc-${n}-${v}`;
    return el("div", { className: "qc-option" },
      el("input", { type: "radio", id, name: n, value: v, checked: cur === v, onChange: () => onSel(v) }),
      el("label", { for: id }, el("span", { "aria-hidden": "true" }, ic), el("span", {}, lbl)));
  })));
}

/** @param {S} d @returns {HTMLElement} */
export function buildQuickPanel(d) {
  return el("div", { className: "stack" },
    radioGroup("sound", t("qc_sound_q"), [["normal", "🔈", t("qc_sound_normal")], ["unusual", "🔊", t("qc_sound_unusual")], ["grinding", "⚙️", t("qc_sound_grinding")]], d.qc.sound, (v) => { d.qc.sound = v; }),
    radioGroup("heat", t("qc_heat_q"), [["cool", "❄️", t("qc_heat_cool")], ["warm", "🌤️", t("qc_heat_warm")], ["too_hot", "🔥", t("qc_heat_too_hot")]], d.qc.heat, (v) => { d.qc.heat = v; }),
    radioGroup("shaking", t("qc_shake_q"), [["normal", "👌", t("qc_shake_normal")], ["more", "〰️", t("qc_shake_more")], ["severe", "💥", t("qc_shake_severe")]], d.qc.shaking, (v) => { d.qc.shaking = v; }),
    radioGroup("leak", t("qc_leak_q"), [["no", "✅", t("no")], ["yes", "🛢️", t("yes")]], d.qc.leak_or_smell ? "yes" : "no", (v) => { d.qc.leak_or_smell = v === "yes"; }));
}

/** @param {S} d @returns {HTMLElement} */
export function buildMeterPanel(d) {
  const hints = el("div", { className: "stack", "aria-live": "polite" });
  const refresh = () => hints.replaceChildren(...checkPlausibility(d.meter, t).map((h) => el("div", { className: "hint-box" }, `💡 ${h}`)));
  /** @type {Array<[string, string, number, number, string]>} */
  const specs = [["vibration_rms", "meter_vib", 0, 50, "0.1"], ["bearing_temp_c", "meter_bearing", -10, 150, "0.5"],
    ["ambient_temp_c", "meter_ambient", -10, 60, "0.5"], ["current_a", "meter_current", 0, 2000, "0.1"], ["hours_since_service", "meter_hours", 0, 100000, "1"]];
  refresh();
  return el("div", { className: "stack" }, hints, ...specs.map(([k, lbl, min, max, step]) =>
    el("div", {}, el("label", { for: `mtr-${k}` }, t(lbl)), el("input", { id: `mtr-${k}`, type: "number", step, min: String(min), max: String(max), value: d.meter[k] ?? "",
      onInput: (/** @type {Event} */ e) => { const v = targetVal(e); d.meter[k] = v === "" ? null : Number(v); refresh(); } }))));
}

/** @param {S} d @param {string} lang @param {(txt: string) => Promise<void>} onParse @returns {HTMLElement} */
export function buildSpeakPanel(d, lang, onParse) {
  /** @type {{ stop: () => void } | null} */
  let rec = null;
  const ta = /** @type {HTMLTextAreaElement} */ (el("textarea", { id: "speak-text", rows: "3", maxlength: "300", value: d.speakText || "",
    onInput: (/** @type {Event} */ e) => { d.speakText = targetVal(e); } }));
  const reset = () => { rec = null; btn.textContent = `🎤 ${t("speak_start")}`; };
  const btn = el("button", { type: "button", className: "btn-accent", hidden: !isSpeechInSupported(), onClick: () => {
    if (rec) { rec.stop(); return; }
    btn.textContent = `⏹️ ${t("speak_stop")}`;
    rec = startListening(lang, { onResult: (x) => { ta.value = x; d.speakText = x; }, onError: reset, onEnd: reset });
  } }, `🎤 ${t("speak_start")}`);
  return el("div", { className: "stack" }, el("p", { className: "muted" }, t("speak_hint")), btn,
    el("label", { for: "speak-text" }, t("speak_transcript")), ta,
    el("button", { type: "button", className: "btn-primary", onClick: () => onParse(ta.value) }, `✨ ${t("speak_parse_btn")}`));
}
