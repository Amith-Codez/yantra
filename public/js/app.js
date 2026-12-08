// @ts-check
/** App bootstrap, router, state & offline sync. */
/** @typedef {Record<string, any>} S */
import { fetchMachineClasses, fetchSampleFleet, postAssess, postPlan, postWorkOrder } from "./api.js";
import { renderShell } from "./components/shell.js";
import { showToast } from "./components/toast.js";
import { formatVerdictText } from "./format.js";
import { loadLanguage, t } from "./i18n.js";
import { navigate } from "./router.js";
import { createInitialState, loadState, reduceAddReading, reduceLoadSample, reduceRemoveMachine, reduceSimulateDays, reduceUndoReading, reduceUpsertMachine, saveState } from "./store.js";
import { openCheckSheet } from "./views/check.js";
import { renderFleetView } from "./views/fleet.js";
import { renderMachineView } from "./views/machine.js";
import { renderSettingsView } from "./views/settings.js";
import { renderWeekView } from "./views/week.js";
import { renderWelcomeView } from "./views/welcome.js";
import { renderWorkOrderView } from "./views/workorder.js";

let st = loadState(), woLang = st.lang, setTab = "machines", macTab = "readings";
/** @type {string | null} */
let flt = null;
/** @type {S[]} */
let cls = [];
/** @type {S | null} */
let plan = null, wo = null;

const segOf = (/** @type {string} */ s) => (st.onboarded || s === "settings" ? s : "welcome");
const go = (/** @type {string} */ h) => navigate(h, window.location.hash, (x) => { window.location.hash = x; }, render);
const commit = (/** @type {S} */ nxt) => { st = nxt; saveState(st); document.documentElement.dataset.theme = st.theme; renderShell(st, segOf((window.location.hash || "#/fleet").split("/")[1] || "fleet"), acts()); };
const refresh1 = async (/** @type {string} */ id) => {
  const m = st.machines.find((x) => x.id === id), r = st.readingsByMachine[id] || [];
  if (!m || !r.length) return null;
  const res = await postAssess(m, r);
  commit({ ...st, assessmentsByMachine: { ...st.assessmentsByMachine, [id]: res }, pendingSyncIds: st.pendingSyncIds.filter((x) => x !== id) });
  return res;
};
const refreshAll = () => Promise.all(st.machines.map((m) => refresh1(m.id).catch(() => null)));
/** @param {string} [id] */
const chk = (id) => openCheckSheet(st, id, async (mId, rd) => {
  commit(reduceAddReading(st, mId, rd, false));
  try { const r = await refresh1(mId); if (r) showToast(`${r.machine_name}: ${formatVerdictText(r.verdict, t)}`); }
  catch { commit({ ...st, pendingSyncIds: Array.from(new Set([...st.pendingSyncIds, mId])) }); showToast(t("offline_saved")); }
  render();
});

async function loadPlan() {
  const items = st.machines.filter((m) => (st.readingsByMachine[m.id] || []).length).map((m) => ({ machine: m, readings: st.readingsByMachine[m.id] }));
  plan = items.length ? await postPlan(items, st.windows, st.technicians).catch(() => null) : { immediate: [], windows: [], unplaced: [] };
  render();
}

/** @param {string} id */
async function loadWO(id) {
  const m = st.machines.find((x) => x.id === id), r = st.readingsByMachine[id] || [];
  if (m && r.length) { wo = await postWorkOrder(m, r, woLang).catch(() => null); render(); }
}

/** @param {string} id @param {number | null} v @param {number | null} tr */
async function setBase(id, v, tr) {
  const m = st.machines.find((x) => x.id === id);
  if (!m) return;
  commit(reduceUpsertMachine(st, { ...m, baseline_vibration_rms: v, baseline_temp_rise_c: tr }));
  await refresh1(id); showToast(t("baseline_updated")); render();
}

const syncAct = (/** @type {(s: S) => S} */ fn, /** @type {string} */ msg) => async () => { commit(fn(st)); await refreshAll(); showToast(t(msg)); render(); };
const acts = () => ({
  onLang: async (/** @type {string} */ l) => { await loadLanguage(l); woLang = l; commit({ ...st, lang: l }); render(); },
  onTheme: (/** @type {string} */ th) => commit({ ...st, theme: th }),
  onLoadSample: async () => { flt = null; commit(reduceLoadSample(st, await fetchSampleFleet())); await refreshAll(); go("#/fleet"); },
  onAddOwn: () => { commit({ ...st, onboarded: true }); setTab = "machines"; go("#/settings"); },
  onOpenCheck: chk, onOpenMachine: (/** @type {string} */ id) => { macTab = "readings"; go(`#/machine/${id}`); },
  onFilter: (/** @type {string | null} */ f) => { flt = f; render(); },
  onSimulate: syncAct((s) => reduceSimulateDays(s, 7), "simulate_done"),
  onUndo: syncAct(reduceUndoReading, "undo_done"),
  onSetBaseline: setBase, onSaveMachine: (/** @type {S} */ m) => { commit(reduceUpsertMachine(st, m)); showToast(t("saved_ok")); render(); },
  onDeleteMachine: (/** @type {string} */ id) => { commit(reduceRemoveMachine(st, id)); render(); },
  onTechChange: async (/** @type {number} */ n) => { commit({ ...st, technicians: n }); await loadPlan(); },
  onAddWindow: (/** @type {S} */ w) => { commit({ ...st, windows: [...st.windows, w] }); render(); },
  onRemoveWindow: (/** @type {string} */ id) => { commit({ ...st, windows: st.windows.filter((w) => w.id !== id) }); render(); },
  onImportRows: async (/** @type {S[]} */ rows) => { let n = st; for (const r of rows) n = reduceAddReading(n, r.machineId, r.reading, false); commit(n); await refreshAll(); render(); },
  onRefresh: render, onReset: () => { flt = null; commit(createInitialState()); go("#/welcome"); },
});

/** @param {string} raw @param {string} param @param {S} a */
function pick(raw, param, a) {
  const woV = st.assessmentsByMachine[param]?.verdict || null, tb = (/** @type {(k: string) => void} */ onTab, /** @type {string} */ activeTab) => ({ ...a, activeTab, onTab });
  /** @type {Record<string, () => HTMLElement>} */
  const views = { welcome: () => renderWelcomeView(st, a), week: () => renderWeekView(st, plan, a),
    machine: () => renderMachineView(st, param, cls, tb((k) => { macTab = k; render(); }, macTab)),
    workorder: () => renderWorkOrderView(wo, woV, woLang, (l) => { woLang = l; loadWO(param); }),
    settings: () => renderSettingsView(st, cls, tb((k) => { setTab = k; render(); }, setTab)) };
  return (views[segOf(raw)] || (() => renderFleetView(st, flt, a)))();
}

function render() {
  const main = document.getElementById("main-content");
  if (!main) return;
  const a = acts(), [, raw = "fleet", param = ""] = (window.location.hash || (st.onboarded ? "#/fleet" : "#/welcome")).split("/");
  renderShell(st, segOf(raw), a); main.replaceChildren(pick(raw, param, a));
}

async function boot() {
  await loadLanguage(st.lang); cls = await fetchMachineClasses().catch(() => []); commit(st);
  if (st.onboarded && st.machines.length) await refreshAll();
  const onHash = () => { const [, seg, p] = (window.location.hash || "#/fleet").split("/"); if (seg === "week") loadPlan(); if (seg === "workorder" && p) loadWO(p); render(); };
  window.addEventListener("hashchange", onHash);
  window.addEventListener("online", () => { if (st.pendingSyncIds.length) refreshAll().then(render); });
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => null);
  onHash();
}
boot();
