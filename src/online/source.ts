/** Sites with a public name. A machine on somebody's own network is nobody's business. */
export const isSite = (s: unknown): s is string => typeof s === 'string' && s.length <= 80 && /^([a-z0-9_-]+\.)+[a-z][a-z0-9-]+$/.test(s) && !/\.(local|localhost|internal|lan|home|corp|intranet|arpa|test)$/.test(s);

/** The site a visit came from: its name only, never the page. 'friend' is a link to a race or a challenge. */
export function source(referrer: string, hash: string, host: string): string {
  if (/^#(race|beat)=/.test(hash)) return 'friend';
  let from = '';
  // An Android app gives its own name here, such as com.reddit.frontpage.
  try { from = new URL(referrer).hostname.toLowerCase().replace(/^www\./, ''); } catch { return 'direct'; }
  if (!from || from === host) return 'direct';
  return isSite(from) ? from : 'other';
}
