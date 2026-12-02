// Translations. English ships today; add a language by copying en.json to <code>.json, translating
// the values and listing it in LOCALES. Keys missing from a translation fall back to English.

import en from "./en.json";

type Messages = Record<string, string>;
const LOCALES: Record<string, () => Promise<Messages>> = {
  en: async () => en,
};

let messages: Messages = en;
export let locale = "en";

/** Picks the best available language for the browser or OS. */
export async function initI18n(preferred: readonly string[] = typeof navigator === "undefined" ? [] : navigator.languages) {
  for (const tag of preferred) {
    const code = tag.toLowerCase().split("-")[0];
    if (LOCALES[code]) {
      messages = { ...en, ...(await LOCALES[code]()) };
      locale = code;
      return;
    }
  }
}

/** Looks up a string; {name} placeholders are replaced from vars. */
export function t(key: string, vars: Record<string, string | number> = {}): string {
  const s = messages[key] ?? (en as Messages)[key] ?? key;
  return s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
}
