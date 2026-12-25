import { cleanName } from '../src/core/challenge';

/* Enough to stop the obvious. The owner can take any other name off the board at /admin. */
const ANYWHERE = ['nigg', 'faggot', 'tranny', 'hitler', 'rapist', 'fuck', 'whore', 'encule', 'connard', 'salope', 'maricon', 'hurensohn', 'fotze', 'schwuchtel', 'caralho'];
/** These also hide inside innocent names, so they only count alone. */
const ALONE = ['nazi', 'kike', 'chink', 'cunt', 'bitch', 'penis', 'porn', 'pute', 'puta', 'fdp', 'negre', 'viado'];
const plain = (s: string) => s.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
  .replace(/[013457@$!]/g, (c) => ({ 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', '@': 'a', $: 's', '!': 'i' })[c]!).replace(/[^a-z]/g, '');

/** The name as it may be shown to others, '' for none, or null when it may not. */
export function publicName(raw: unknown): string | null {
  const name = cleanName(raw), p = plain(name);
  return ANYWHERE.some((w) => p.includes(w)) || ALONE.includes(p) ? null : name;
}
