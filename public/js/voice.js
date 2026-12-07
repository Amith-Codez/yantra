// @ts-check
/** Feature-detected Web Speech API helpers. */

/** @type {Record<string, string>} */
const LOCALES = { en: "en-IN", hi: "hi-IN", mr: "mr-IN" };

function getRecognitionCtor() {
  if (typeof window === "undefined") return null;
  const w = /** @type {any} */ (window);
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

/** @returns {boolean} */
export const isSpeechInSupported = () => Boolean(getRecognitionCtor());
/** @returns {boolean} */
export const isSpeechOutSupported = () => typeof window !== "undefined" && "speechSynthesis" in window;

/** @param {string} lang @param {{ onResult: (text: string) => void, onError: () => void, onEnd: () => void }} handlers @returns {{ stop: () => void } | null} */
export function startListening(lang, handlers) {
  const Ctor = getRecognitionCtor();
  if (!Ctor) return null;
  const rec = new Ctor();
  rec.lang = LOCALES[lang] || "en-IN";
  rec.interimResults = false;
  rec.maxAlternatives = 1;
  rec.onresult = (/** @type {any} */ ev) => { const txt = ev.results?.[0]?.[0]?.transcript || ""; if (txt) handlers.onResult(txt); };
  rec.onerror = () => handlers.onError();
  rec.onend = () => handlers.onEnd();
  rec.start();
  return { stop: () => rec.stop() };
}

/** @param {string} text @param {string} lang */
export function readAloud(text, lang) {
  if (!isSpeechOutSupported()) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = LOCALES[lang] || "en-IN";
  window.speechSynthesis.speak(u);
}
