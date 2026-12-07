// @ts-check
/** Accessible 3-way segmented control. */

import { el } from "../dom.js";

/** @param {Array<{ id: string, label: string }>} options @param {string} activeId @param {(id: string) => void} onChange @returns {HTMLElement} */
export function renderSegmented(options, activeId, onChange) {
  const idx = Math.max(0, options.findIndex((o) => o.id === activeId));
  const box = el("div", { className: "segmented", role: "tablist", dataset: { activeIndex: String(idx) } },
    el("div", { className: "segmented-thumb", "aria-hidden": "true" }));
  options.forEach((opt, i) => box.append(el("button", {
    type: "button", role: "tab", className: "segmented-btn", "aria-selected": opt.id === activeId ? "true" : "false",
    onClick: () => { box.dataset.activeIndex = String(i); onChange(opt.id); },
  }, opt.label)));
  return box;
}
