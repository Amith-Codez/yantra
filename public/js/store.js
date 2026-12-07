// @ts-check
/** Versioned localStorage state and pure reducers (key: yantra:v1). */
/** @typedef {Record<string, any>} S */

export const STORAGE_KEY = "yantra:v1";

/** @returns {S} */
export const createInitialState = () => ({
  version: 1, onboarded: false, lang: "en", theme: "light", technicians: 2,
  windows: [], machines: [], readingsByMachine: {}, assessmentsByMachine: {}, lastSaved: null, pendingSyncIds: [],
});

/** @returns {S} */
export function loadState() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    return parsed?.version === 1 ? { ...createInitialState(), ...parsed } : createInitialState();
  } catch { return createInitialState(); }
}

/** @param {S} state */
export function saveState(state) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch { /* ignore */ }
}

/** @param {S} state @param {S[]} fleet @returns {S} */
export function reduceLoadSample(state, fleet) {
  const machines = fleet.map((i) => ({ id: i.id, name: i.name, machine_class: i.machine_class, rated_current_a: i.rated_current_a,
    criticality: i.criticality, drift: i.drift, custom_limits: i.custom_limits || null, baseline_vibration_rms: null, baseline_temp_rise_c: null }));
  /** @type {Record<string, any[]>} */
  const readingsByMachine = {};
  for (const item of fleet) readingsByMachine[item.id] = item.readings || [];
  return { ...state, onboarded: true, machines, readingsByMachine, assessmentsByMachine: {}, lastSaved: null, pendingSyncIds: [] };
}

/** @param {S} state @param {S} m @returns {S} */
export function reduceUpsertMachine(state, m) {
  const exists = state.machines.some((/** @type {S} */ x) => x.id === m.id);
  const machines = exists ? state.machines.map((/** @type {S} */ x) => (x.id === m.id ? m : x)) : [...state.machines, m];
  const readingsByMachine = { ...state.readingsByMachine, [m.id]: state.readingsByMachine[m.id] || [] };
  return { ...state, onboarded: true, machines, readingsByMachine };
}

/** @param {S} state @param {string} id @returns {S} */
export function reduceRemoveMachine(state, id) {
  const readingsByMachine = { ...state.readingsByMachine }, assessmentsByMachine = { ...state.assessmentsByMachine };
  delete readingsByMachine[id]; delete assessmentsByMachine[id];
  return { ...state, machines: state.machines.filter((/** @type {S} */ m) => m.id !== id), readingsByMachine, assessmentsByMachine };
}

/** @param {S} state @param {string} id @param {S} reading @param {boolean} [offline] @returns {S} */
export function reduceAddReading(state, id, reading, offline = false) {
  const next = [...(state.readingsByMachine[id] || []), reading];
  const pending = offline ? Array.from(new Set([...state.pendingSyncIds, id])) : state.pendingSyncIds.filter((/** @type {string} */ x) => x !== id);
  return { ...state, readingsByMachine: { ...state.readingsByMachine, [id]: next }, lastSaved: { machineId: id, timestamp: reading.timestamp }, pendingSyncIds: pending };
}

/** @param {S} state @returns {S} */
export function reduceUndoReading(state) {
  if (!state.lastSaved) return state;
  const { machineId, timestamp } = state.lastSaved, cur = state.readingsByMachine[machineId] || [];
  const idx = cur.findLastIndex((/** @type {S} */ r) => r.timestamp === timestamp);
  if (idx === -1) return { ...state, lastSaved: null };
  return { ...state, readingsByMachine: { ...state.readingsByMachine, [machineId]: [...cur.slice(0, idx), ...cur.slice(idx + 1)] }, lastSaved: null };
}

/** @param {S} m @param {S[]} hist @param {number} days @returns {S | null} */
function nextDrifted(m, hist, days) {
  const last = hist[hist.length - 1];
  if (!m.drift || !last || last.mode !== "meter") return null;
  const r1 = (/** @type {number} */ v) => Math.round(v * 10) / 10;
  return { ...last, timestamp: new Date(new Date(last.timestamp).getTime() + days * 86400_000).toISOString(),
    vibration_rms: Math.min(50, Math.max(0, r1((last.vibration_rms || 0) + m.drift.vibration_per_day * days))),
    bearing_temp_c: Math.min(150, r1((last.bearing_temp_c || 45) + m.drift.bearing_temp_per_day * days)),
    current_a: Math.min(2000, Math.max(0, r1((last.current_a || m.rated_current_a) + m.drift.current_per_day * days))),
    hours_since_service: Math.round((last.hours_since_service || 0) + m.drift.hours_per_day * days) };
}

/** @param {S} state @param {number} [days] @returns {S} */
export function reduceSimulateDays(state, days = 7) {
  const readingsByMachine = { ...state.readingsByMachine };
  for (const m of state.machines) {
    const hist = readingsByMachine[m.id] || [], next = nextDrifted(m, hist, days);
    if (next) readingsByMachine[m.id] = [...hist, next];
  }
  return { ...state, readingsByMachine, lastSaved: null };
}
