// Interface language. Translations live only in src/locales; add a language by adding a file and listing it here.
import { useSyncExternalStore } from 'react';
import en from './locales/en.json';
import zh from './locales/zh.json';

export const LOCALES = { en, zh } as const;
export type Lang = keyof typeof LOCALES;
export const LANGS = Object.keys(LOCALES) as Lang[];
type Key = Exclude<keyof typeof en, 'channelNames'>;

const KEY = 'ari:lang';
const isLang = (v: unknown): v is Lang => LANGS.includes(v as Lang);

function remember(l: Lang) {
  try {
    localStorage.setItem(KEY, l);
  } catch {
    // private mode
  }
}

function initial(): Lang {
  // Shared links carry the language. Take it out of the address so a later switch is not overridden on reload.
  const url = new URL(location.href);
  const asked = url.searchParams.get('lang');
  if (isLang(asked)) {
    url.search = url.search.replace(/([?&])lang=[^&]*(&|$)/, (_, a: string, b: string) => (b ? a : ''));
    history.replaceState(history.state, '', url);
    remember(asked);
    return asked;
  }
  try {
    const stored = localStorage.getItem(KEY);
    if (isLang(stored)) return stored;
  } catch {
    // private mode
  }
  return 'en';
}

let lang = initial();
const listeners = new Set<() => void>();
const apply = () => {
  document.documentElement.lang = lang === 'zh' ? 'zh-CN' : lang;
  document.querySelector('meta[name=description]')?.setAttribute('content', LOCALES[lang].description);
};
apply();

export function setLang(next: Lang) {
  lang = next;
  remember(next);
  apply();
  listeners.forEach((l) => l());
}

export function useI18n() {
  const current = useSyncExternalStore((l) => (listeners.add(l), () => listeners.delete(l)), () => lang);
  return I18N[current];
}

const make = (l: Lang) => ({
  lang: l,
  t: (key: Key, values: Record<string, string | number> = {}) => LOCALES[l][key].replace(/\{(\w+)\}/g, (_, k: string) => String(values[k] ?? '')),
  channel: (id: string) => (LOCALES[l].channelNames as Record<string, string>)[id] ?? LOCALES[l].channelNames.other,
});
const I18N = Object.fromEntries(LANGS.map((l) => [l, make(l)])) as Record<Lang, ReturnType<typeof make>>;
