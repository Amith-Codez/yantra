// @ts-check
/** Accessible ARIA tablist + single visible tabpanel with keyboard arrow support. */
import { el } from "../dom.js";
import { getTabTargetIndex } from "../router.js";

/** @param {Array<{ id: string, label: string, panel: () => HTMLElement }>} items @param {string} activeId @param {(id: string) => void} onSel @param {string} label */
export function renderTabs(items, activeId, onSel, label) {
  const safeId = items.some((x) => x.id === activeId) ? activeId : items[0].id;
  /** @type {HTMLButtonElement[]} */
  const btns = [];
  const list = el("div", { className: "tablist", role: "tablist", "aria-label": label },
    ...items.map((it, i) => {
      const act = it.id === safeId;
      const b = /** @type {HTMLButtonElement} */ (el("button", {
        type: "button", id: `tab-${it.id}`, role: "tab", className: "tab-btn", "aria-selected": act ? "true" : "false", tabindex: act ? "0" : "-1",
        onClick: () => onSel(it.id),
        onKeydown: (/** @type {KeyboardEvent} */ ev) => {
          const nxt = getTabTargetIndex(i, items.length, ev.key);
          if (nxt === null) return;
          ev.preventDefault(); onSel(items[nxt].id); requestAnimationFrame(() => btns[nxt]?.focus());
        },
      }, it.label));
      btns.push(b); return b;
    }));
  const cur = items.find((x) => x.id === safeId) || items[0];
  return el("div", { className: "stack-sm" }, list, el("div", { role: "tabpanel", "aria-labelledby": `tab-${cur.id}`, tabindex: "0", className: "tabpanel-inner" }, cur.panel()));
}
