// @ts-check
/** App bootstrap, hash router, state orchestration, and offline sync. */
/** @typedef {Record<string, any>} S */
import { fetchMachineClasses, fetchSampleFleet, postAssess, postPlan, postWorkOrder } from "./api.js";
import { renderDangerBanner } from "./components/banner.js";
import { showToast } from "./components/toast.js";
import { el } from "./dom.js";
import { formatVerdict } from "./format.js";
import { loadLanguage, t } from "./i18n.js";
import { createInitialState, loadState, reduceAddReading, reduceLoadSample, reduceRemoveMachine, reduceSimulateDays, reduceUndoReading, reduceUpsertMachine, saveState } from "./store.js";
import { openCheckSheet } from "./views/check.js";
import { renderFleetView } from "./views/fleet.js";
import { renderMachineView } from "./views/machine.js";
import { renderSettingsView } from "./views/settings.js";
import { renderWeekView } from "./views/week.js";
import { renderWelcomeView } from "./views/welcome.js";
import { renderWorkOrderView } from "./views/workorder.js";

let state = loadState(), woLang = state.lang;
/** @type {S[]} */
let classesCache = [];
/** @type {S | null} */
let weekPlan = null, woCache = null;

/** @param {S} next */
function commit(next) {
  state = next; saveState(state);
  document.documentElement.dataset.theme = state.theme;
  renderChrome(); renderDangerBanner(state.machines, state.assessmentsByMachine);
}

/** @param {string} seg */
function renderNav(seg) {
  const nav = document.getElementById("main-nav");
  if (!nav) return;
  nav.hidden = !state.onboarded;
  const lnk = (/** @type {string} */ h, /** @type {string} */ lbl, /** @type {boolean} */ cur) => el("a", { href: h, className: "nav-link", "aria-current": cur ? "page" : false }, lbl);
  nav.replaceChildren(lnk("#/fleet", `🏭 ${t("nav_fleet")}`, seg === "fleet" || seg === "machine"),
    el("button", { type: "button", className: "nav-link", onClick: () => triggerCheck() }, `🩺 ${t("nav_check")}`),
    lnk("#/week", `🗓️ ${t("nav_week")}`, seg === "week"), lnk("#/settings", `⚙️ ${t("nav_settings")}`, seg === "settings"));
}

function renderChrome() {
  const acts = document.getElementById("topbar-actions"), skip = document.getElementById("skip-link"), brand = document.getElementById("brand-name");
  if (skip) skip.textContent = t("skip_to_content");
  if (brand) brand.textContent = t("app_name");
  renderNav((window.location.hash || "#/fleet").split("/")[1] || "fleet");
  if (!acts) return;
  const lbl = state.theme === "dark" ? `☀️ ${t("theme_light")}` : `🌙 ${t("theme_dark")}`;
  acts.replaceChildren(el("button", { type: "button", className: "btn-nav-action", onClick: () => commit({ ...state, theme: state.theme === "dark" ? "light" : "dark" }) }, lbl));
}

/** @param {string} id */
async function refreshOne(id) {
  const m = state.machines.find((/** @type {S} */ x) => x.id === id), r = state.readingsByMachine[id] || [];
  if (!m || !r.length) return null;
  const res = await postAssess(m, r);
  commit({ ...state, assessmentsByMachine: { ...state.assessmentsByMachine, [id]: res }, pendingSyncIds: state.pendingSyncIds.filter((/** @type {string} */ x) => x !== id) });
  return res;
}

const refreshAll = () => Promise.all(state.machines.map((/** @type {S} */ m) => refreshOne(m.id).catch(() => null)));

/** @param {string} [id] */
function triggerCheck(id) {
  openCheckSheet(state, id, async (mId, reading) => {
    commit(reduceAddReading(state, mId, reading, false));
    try { const res = await refreshOne(mId); if (res) showToast(`${res.machine_name}: ${formatVerdict(res.verdict, t)}`); }
    catch { commit({ ...state, pendingSyncIds: Array.from(new Set([...state.pendingSyncIds, mId])) }); showToast(t("offline_saved")); }
    renderRoute();
  });
}

async function loadPlan() {
  const items = state.machines.filter((/** @type {S} */ m) => (state.readingsByMachine[m.id] || []).length).map((/** @type {S} */ m) => ({ machine: m, readings: state.readingsByMachine[m.id] }));
  weekPlan = items.length ? await postPlan(items, state.windows, state.technicians).catch(() => null) : { immediate: [], windows: [], unplaced: [] };
  renderRoute();
}

/** @param {string} id */
async function loadWO(id) {
  const m = state.machines.find((/** @type {S} */ x) => x.id === id), r = state.readingsByMachine[id] || [];
  if (m && r.length) { woCache = await postWorkOrder(m, r, woLang).catch(() => null); renderRoute(); }
}

/** @param {string} id @param {number | null} v @param {number | null} tr */
async function updateBaseline(id, v, tr) {
  const m = state.machines.find((/** @type {S} */ x) => x.id === id);
  if (!m) return;
  commit(reduceUpsertMachine(state, { ...m, baseline_vibration_rms: v, baseline_temp_rise_c: tr }));
  await refreshOne(id); showToast(t("baseline_updated")); renderRoute();
}

const getActions = () => ({
  onLang: async (/** @type {string} */ l) => { await loadLanguage(l); woLang = l; commit({ ...state, lang: l }); renderRoute(); },
  onTheme: (/** @type {string} */ th) => commit({ ...state, theme: th }),
  onLoadSample: async () => { commit(reduceLoadSample(state, await fetchSampleFleet())); await refreshAll(); window.location.hash = "#/fleet"; },
  onAddOwn: () => { commit({ ...state, onboarded: true }); window.location.hash = "#/settings"; },
  onOpenCheck: triggerCheck,
  onSimulate: async () => { commit(reduceSimulateDays(state, 7)); await refreshAll(); showToast(t("simulate_done")); renderRoute(); },
  onUndo: async () => { commit(reduceUndoReading(state)); await refreshAll(); showToast(t("undo_done")); renderRoute(); },
  onSetBaseline: updateBaseline,
  onSaveMachine: (/** @type {S} */ m) => { commit(reduceUpsertMachine(state, m)); showToast(t("saved_ok")); renderRoute(); },
  onDeleteMachine: (/** @type {string} */ id) => { commit(reduceRemoveMachine(state, id)); renderRoute(); },
  onTechChange: async (/** @type {number} */ n) => { commit({ ...state, technicians: n }); await loadPlan(); },
  onAddWindow: (/** @type {S} */ w) => { commit({ ...state, windows: [...state.windows, w] }); renderRoute(); },
  onRemoveWindow: (/** @type {string} */ id) => { commit({ ...state, windows: state.windows.filter((/** @type {S} */ w) => w.id !== id) }); renderRoute(); },
  onImportRows: async (/** @type {S[]} */ rows) => {
    let next = state; for (const r of rows) next = reduceAddReading(next, r.machineId, r.reading, false);
    commit(next); await refreshAll(); renderRoute();
  },
  onReset: () => { commit(createInitialState()); window.location.hash = "#/welcome"; },
});

/** @param {string} raw */
const resolveSeg = (raw) => (state.onboarded || raw === "settings" ? raw : "welcome");

function renderRoute() {
  const main = document.getElementById("main-content");
  if (!main) return;
  const acts = getActions(), [, raw = "fleet", param = ""] = (window.location.hash || (state.onboarded ? "#/fleet" : "#/welcome")).split("/");
  /** @type {Record<string, () => HTMLElement>} */
  const views = {
    welcome: () => renderWelcomeView(state, acts), machine: () => renderMachineView(state, param, classesCache, acts),
    week: () => renderWeekView(state, weekPlan, acts), workorder: () => renderWorkOrderView(woCache, woLang, (l) => { woLang = l; loadWO(param); }),
    settings: () => renderSettingsView(state, classesCache, acts),
  };
  main.replaceChildren((views[resolveSeg(raw)] || (() => renderFleetView(state, acts)))());
}

async function bootstrap() {
  await loadLanguage(state.lang);
  classesCache = await fetchMachineClasses().catch(() => []);
  commit(state);
  if (state.onboarded && state.machines.length) await refreshAll();
  const onHash = () => {
    const [, seg, param] = (window.location.hash || "#/fleet").split("/");
    if (seg === "week") loadPlan();
    if (seg === "workorder" && param) loadWO(param);
    renderRoute();
  };
  window.addEventListener("hashchange", onHash);
  window.addEventListener("online", () => { if (state.pendingSyncIds.length) refreshAll().then(renderRoute); });
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => null);
  onHash();
}

bootstrap();
