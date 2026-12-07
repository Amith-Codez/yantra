// @ts-check
/** Top danger banner when any machine is STOP_NOW. */

import { el } from "../dom.js";
import { t } from "../i18n.js";

/** @param {Array<{ id: string, name: string }>} machines @param {Record<string, any>} assessmentsByMachine */
export function renderDangerBanner(machines, assessmentsByMachine) {
  const slot = document.getElementById("danger-banner-slot");
  if (!slot) return;
  const stopped = machines.filter((m) => assessmentsByMachine[m.id]?.verdict === "STOP_NOW");
  if (stopped.length === 0) { slot.replaceChildren(); return; }
  slot.replaceChildren(el("div", { className: "danger-banner", role: "alert" },
    el("div", { className: "danger-banner-inner" },
      el("span", {}, `⛔ ${t("danger_stop_banner")} ${stopped.map((m) => m.name).join(", ")}`),
      el("a", { href: `#/workorder/${stopped[0].id}`, className: "btn btn-accent" }, t("danger_view_btn")))));
}
