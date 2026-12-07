// @ts-check
/** Fetch wrapper with timeout, error envelopes, and debouncer. */
/** @typedef {Record<string, any>} S */

export class ApiError extends Error {
  /** @param {string} code @param {string} message @param {number} status */
  constructor(code, message, status) { super(message); this.code = code; this.status = status; }
}

/** @param {string} path @param {RequestInit} [opts] @returns {Promise<any>} */
async function requestJson(path, opts = {}) {
  const ctrl = new AbortController(), timer = setTimeout(() => ctrl.abort(), 10_000);
  try {
    const res = await fetch(path, { ...opts, signal: ctrl.signal, headers: { "Content-Type": "application/json", ...(opts.headers || {}) } });
    const data = await res.json().catch(() => null);
    if (!res.ok) { const err = data?.error || { code: "http_error", message: res.statusText }; throw new ApiError(err.code, err.message, res.status); }
    return data;
  } finally { clearTimeout(timer); }
}

/** @param {S} m @returns {S} */
function cleanMachine(m) {
  /** @type {S} */
  const out = { id: m.id, name: m.name, machine_class: m.machine_class, rated_current_a: m.rated_current_a,
    criticality: m.criticality || { bottleneck: false, has_standby: true, downtime_cost_per_hour: 0 } };
  for (const k of ["service_interval_hours", "custom_limits", "baseline_vibration_rms", "baseline_temp_rise_c"]) {
    if (m[k] !== null && m[k] !== undefined) out[k] = m[k];
  }
  return out;
}

/** @param {string} p @param {S} body */
const post = (p, body) => requestJson(p, { method: "POST", body: JSON.stringify(body) });

/** @returns {Promise<S[]>} */
export const fetchSampleFleet = () => requestJson("/api/sample-fleet");
/** @returns {Promise<S[]>} */
export const fetchMachineClasses = () => requestJson("/api/machine-classes");
/** @param {S} m @param {S[]} readings @param {string} [now] @returns {Promise<S>} */
export const postAssess = (m, readings, now) => post("/api/assess", { machine: cleanMachine(m), readings, ...(now ? { now } : {}) });
/** @param {Array<{ machine: S, readings: S[] }>} items @param {S[] | null} windows @param {number} technicians @returns {Promise<S>} */
export const postPlan = (items, windows, technicians) => post("/api/plan", {
  machines: items.map((i) => ({ machine: cleanMachine(i.machine), readings: i.readings })), windows: windows?.length ? windows : null, technicians,
});
/** @param {S} m @param {S[]} readings @param {string} lang @returns {Promise<S>} */
export const postWorkOrder = (m, readings, lang) => post("/api/workorder", { machine: cleanMachine(m), readings, lang });
/** @param {string} text @param {string} lang @param {string[]} fleetNames @returns {Promise<S>} */
export const postParseVoice = (text, lang, fleetNames) => post("/api/parse-voice", { text, lang, fleet_names: fleetNames });

/** @template {(...args: any[]) => any} F @param {F} fn @param {number} [waitMs] @returns {(...args: Parameters<F>) => void} */
export function debounce(fn, waitMs = 250) {
  /** @type {ReturnType<typeof setTimeout> | null} */
  let timer = null;
  return (...args) => { if (timer) clearTimeout(timer); timer = setTimeout(() => fn(...args), waitMs); };
}
