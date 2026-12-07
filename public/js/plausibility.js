// @ts-check
/** Pure plausibility checks, OEM limits check, and CSV parser. */
/** @param {unknown} v */
const isNum = (v) => typeof v === "number" && Number.isFinite(v);

/** @param {{ vibration_rms?: number | null, bearing_temp_c?: number | null, ambient_temp_c?: number | null, current_a?: number | null }} r @param {(k: string, v?: Record<string, string | number>) => string} tr */
export function checkPlausibility(r, tr) {
  /** @type {string[]} */
  const hints = [];
  if (isNum(r.vibration_rms) && Number(r.vibration_rms) > 30) hints.push(tr("plaus_vib_temp", { val: Number(r.vibration_rms) }));
  if (isNum(r.bearing_temp_c) && Number(r.bearing_temp_c) > 120) hints.push(tr("plaus_temp_f", { val: Number(r.bearing_temp_c) }));
  if (isNum(r.ambient_temp_c) && Number(r.ambient_temp_c) > 50) hints.push(tr("plaus_ambient_high", { val: Number(r.ambient_temp_c) }));
  if (r.current_a === 0) hints.push(tr("plaus_current_zero"));
  return hints;
}

/** @param {number} ab @param {number} bc @param {number} cd */
export const isValidLimits = (ab, bc, cd) => ab > 0 && ab < bc && bc < cd && cd <= 50;

/** @param {string | undefined} s */
function optNum(s) { const t = (s || "").trim(); if (!t) return null; const n = Number(t); return Number.isFinite(n) ? n : Number.NaN; }

/** @param {number} ln @param {Record<string, number | null>} n */
function checkBounds(ln, n) {
  if (Object.values(n).some((v) => v !== null && Number.isNaN(v))) return `Line ${ln}: invalid number`;
  if (n.vib === null) return `Line ${ln}: vibration required`;
  /** @type {Array<[number | null, number, number, string]>} */
  const rules = [[n.vib, 0, 50, "vibration must be 0..50"], [n.bear, -10, 150, "bearing temp -10..150"], [n.amb, -10, 60, "ambient temp -10..60"], [n.curr, 0, 2000, "current 0..2000"]];
  for (const [v, lo, hi, msg] of rules) if (v !== null && (v < lo || v > hi)) return `Line ${ln}: ${msg}`;
  return null;
}

/** @param {string[]} cols @param {number} ln @param {Map<string, string>} map @returns {{ machineId: string, reading: Record<string, unknown> } | { error: string }} */
function parseRow(cols, ln, map) {
  const [name, ts, v, b, a, c, h] = cols.map((x) => x.trim());
  const machineId = map.get((name || "").toLowerCase());
  if (!machineId) return { error: `Line ${ln}: unknown machine "${name || ""}"` };
  const dt = new Date(ts || "");
  if (Number.isNaN(dt.getTime())) return { error: `Line ${ln}: invalid date "${ts || ""}"` };
  const nums = { vib: optNum(v), bear: optNum(b), amb: optNum(a), curr: optNum(c), hrs: optNum(h) };
  const err = checkBounds(ln, nums);
  if (err) return { error: err };
  return { machineId, reading: { timestamp: dt.toISOString(), mode: "meter", vibration_rms: nums.vib, bearing_temp_c: nums.bear, ambient_temp_c: nums.amb, current_a: nums.curr, hours_since_service: nums.hrs, breakdown: false, note: "" } };
}

/** @param {string} csv @param {Array<{ id: string, name: string }>} machines */
export function parseReadingsCsv(csv, machines) {
  const map = new Map(machines.map((m) => [m.name.toLowerCase(), m.id]));
  const lines = csv.split(/\r?\n/).filter((l) => l.trim().length > 0);
  /** @type {Array<{ machineId: string, reading: Record<string, unknown> }>} */
  const imported = [];
  /** @type {string[]} */
  const errors = [];
  for (let i = 0; i < lines.length; i += 1) {
    if (i === 0 && lines[i].toLowerCase().includes("machine_name")) continue;
    const cols = lines[i].split(",");
    if (cols.length < 3) { errors.push(`Line ${i + 1}: expected at least 3 columns`); continue; }
    const p = parseRow(cols, i + 1, map);
    if ("error" in p) errors.push(p.error); else imported.push(p);
  }
  return { imported, errors };
}
