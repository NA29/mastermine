import type { SOURCES } from './wire';

type Source = (typeof SOURCES)[number];
const KNOWN: [Source, RegExp][] = [
  // Mail and documents are not a search, whoever runs them.
  ['other', /^(mail|docs|drive|chat)\.google\.|\.android\.gm$/],
  ['google', /(^|\.)google\./],
  ['search', /(^|\.)(bing|duckduckgo|ecosia|qwant|startpage|kagi|yahoo|brave|yandex|baidu)\./],
  ['reddit', /(^|\.)reddit\./],
  ['hackernews', /^(news\.ycombinator\.com|hn\.algolia\.com)$/],
  ['itch', /(^|\.)itch\.(io|zone)$/],
  ['github', /(^|\.)github\.(com|io)$/],
  ['youtube', /(^|\.)(youtube\.|youtu\.be$)/],
  ['social', /(^|\.)(x\.com|t\.co|twitter\.|facebook\.|instagram\.|tiktok\.|threads\.|linkedin\.|lnkd\.in$|discord\.|discordapp\.|bsky\.|pinterest\.|whatsapp\.|telegram\.|t\.me$)/],
];

/** The kind of place a visit came from. The address itself stays here. */
export function source(referrer: string, hash: string, host: string): Source {
  if (/^#(race|beat)=/.test(hash)) return 'friend';
  let from = '';
  try { from = new URL(referrer).hostname.toLowerCase(); } catch { return 'direct'; }
  if (!from || from === host) return 'direct';
  return KNOWN.find(([, is]) => is.test(from))?.[0] ?? 'other';
}
