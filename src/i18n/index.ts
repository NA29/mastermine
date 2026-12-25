import { signal } from '@preact/signals';
import en from './en';

export type Key = keyof typeof en;
export type Pack = Record<Key, string>;
export const LANGS = { en: 'English', fr: 'Français', es: 'Español', de: 'Deutsch', pt: 'Português' } as const;
export type Lang = keyof typeof LANGS;

const load: Record<Exclude<Lang, 'en'>, () => Promise<{ default: Pack }>> = {
  fr: () => import('./fr'), es: () => import('./es'), de: () => import('./de'), pt: () => import('./pt'),
};

/** What is on screen now. Changes only once its texts have arrived. */
export const lang = signal<Lang>('en');
let pack: Pack = en, plural = new Intl.PluralRules('en');

export const isLang = (s: unknown): s is Lang => typeof s === 'string' && Object.hasOwn(LANGS, s);
/** The first of the reader's languages that there is a translation for. */
export const guess = (wanted: readonly string[] = navigator.languages ?? []): Lang => wanted.map((l) => l.slice(0, 2).toLowerCase()).find(isLang) ?? 'en';

export function use(l: Lang, p: Pack) {
  pack = p;
  plural = new Intl.PluralRules(l);
  lang.value = l;
  if (typeof document !== 'undefined') document.documentElement.lang = l;
}
let wanted: Lang = 'en';
export async function speak(l: Lang) {
  wanted = l;
  try {
    const p = l === 'en' ? en : (await load[l]()).default;
    if (wanted === l) use(l, p);
  } catch { /* offline before this language was ever fetched: stay with what there is */ }
}

/** `{n}` is a value. `{n|cube|# cubes}` picks by number, and # is the number. */
export function fill(text: string, p: Record<string, string | number>, rules = plural): string {
  return text.replace(/\{(\w+)(?:\|([^|}]*)\|([^}]*))?\}/g, (_, k: string, one?: string, many?: string) => {
    const v = p[k] ?? '';
    return one === undefined ? String(v) : (rules.select(+v) === 'one' ? one : many!).replaceAll('#', String(v));
  });
}
export function t(k: Key, p?: Record<string, string | number>): string {
  void lang.value; // whoever shows this text follows the language
  return p ? fill(pack[k], p) : pack[k];
}
