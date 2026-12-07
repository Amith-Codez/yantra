// @ts-check
/** Lazy-loaded i18n bundle loader and template formatter. */

/** @type {Record<string, Record<string, string>>} */
const dicts = {};
let activeLang = "en";

/** @param {string} lang @param {(url: string) => Promise<Response>} [fetcher] @returns {Promise<Record<string, string>>} */
export async function loadLanguage(lang, fetcher = (u) => fetch(u)) {
  const safe = lang === "hi" || lang === "mr" ? lang : "en";
  if (!dicts[safe]) {
    const res = await fetcher(`/i18n/${safe}.json`);
    if (!res.ok) throw new Error(`Failed to load language ${safe}`);
    dicts[safe] = /** @type {Record<string, string>} */ (await res.json());
  }
  activeLang = safe;
  if (typeof document !== "undefined") document.documentElement.lang = safe;
  return dicts[safe];
}

/** @param {string} lang @param {Record<string, string>} table */
export function setDictForTest(lang, table) { dicts[lang] = table; activeLang = lang; }

/** @param {string} key @param {Record<string, string | number>} [vars] @returns {string} */
export function t(key, vars = {}) {
  let str = (dicts[activeLang] || dicts.en || {})[key] || key;
  for (const [k, v] of Object.entries(vars)) str = str.replaceAll(`{${k}}`, String(v));
  return str;
}

/** @returns {string} */
export const getActiveLang = () => activeLang;
