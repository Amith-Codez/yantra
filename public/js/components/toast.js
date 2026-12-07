// @ts-check
/** Live-region toast banner. */

import { announce, el } from "../dom.js";

/** @param {string} message @param {number} [durationMs] */
export function showToast(message, durationMs = 3500) {
  const region = document.getElementById("toast-region");
  announce(message);
  if (!region) return;
  const node = el("div", { className: "toast" }, message);
  region.append(node);
  setTimeout(() => node.remove(), durationMs);
}
