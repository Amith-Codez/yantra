// @ts-check
/** Work Order view: safety first, steps, read aloud, WhatsApp, print, copy. */
/** @typedef {Record<string, any>} S */
import { showToast } from "../components/toast.js";
import { el } from "../dom.js";
import { formatWorkOrderText } from "../format.js";
import { t } from "../i18n.js";
import { isSpeechOutSupported, readAloud } from "../voice.js";

/** @param {string} txt @param {string} lang */
function actionsRow(txt, lang) {
  return el("div", { className: "row no-print" },
    el("button", { type: "button", className: "btn-accent", hidden: !isSpeechOutSupported(), onClick: () => readAloud(txt.replaceAll("*", ""), lang) }, `🔊 ${t("wo_read_aloud")}`),
    el("a", { href: `https://wa.me/?text=${encodeURIComponent(txt)}`, target: "_blank", rel: "noopener noreferrer", className: "btn btn-primary" }, `📲 ${t("wo_whatsapp")}`),
    el("button", { type: "button", onClick: () => window.print() }, `🖨️ ${t("wo_print")}`),
    el("button", { type: "button", onClick: async () => { if (navigator.clipboard) await navigator.clipboard.writeText(txt); showToast(t("wo_copied")); } }, `📋 ${t("wo_copy")}`));
}

/** @param {S | null} wo @param {string} lang @param {(l: string) => void} onLang */
export function renderWorkOrderView(wo, lang, onLang) {
  if (!wo) return el("section", { className: "stack" }, el("h1", {}, t("wo_title")), el("div", { className: "skeleton" }));
  const txt = formatWorkOrderText(wo, t);
  const sel = el("select", { id: "wo-lang", onChange: (/** @type {Event} */ ev) => onLang(/** @type {HTMLSelectElement} */ (ev.target).value) },
    el("option", { value: "en", selected: lang === "en" }, "English"), el("option", { value: "hi", selected: lang === "hi" }, "हिंदी"), el("option", { value: "mr", selected: lang === "mr" }, "मराठी"));
  const steps = el("ol", { className: "step-list" }, ...wo.steps.map((/** @type {S} */ s) =>
    el("li", { className: "step-item", dataset: { kind: s.kind } }, el("span", { className: "step-badge" }, s.id), el("span", {}, s.text))));
  const src = wo.source === "gemini" ? t("wo_source_gemini") : t("wo_source_template");
  return el("section", { className: "stack" },
    el("div", { className: "page-head" }, el("h1", {}, `${t("wo_title")}: ${wo.machine_name}`), el("div", { className: "row no-print" }, el("label", { for: "wo-lang" }, t("settings_lang")), sel)),
    el("div", { className: "hint-box" }, `🦺 ${t("wo_safety_notice")}`), actionsRow(txt, lang), steps,
    el("div", { className: "card stack" }, el("strong", {}, t("wo_hours", { hours: wo.est_hours })), el("div", {}, `${t("wo_parts")}: ${wo.parts.length ? wo.parts.join(", ") : "—"}`), el("div", { className: "muted" }, src)));
}
