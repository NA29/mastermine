/* Dates, times and numbers as they are written on the owner's page. Days are the server's, so always UTC. */

export const num = (n: number) => n.toLocaleString('en');
export const many = (n: number, one: string, more = one + 's') => `${num(n)}\u00a0${n === 1 ? one : more}`;
export const percent = (n: number, of: number) => {
  const p = (n / of) * 100;
  // 0% and 100% only when it is none and all of them.
  return p > 0 && p < 1 ? 'under 1%' : `${p > 99 && p < 100 ? 99 : Math.round(p)}%`;
};

/** How long, in the one unit that says it best: "45 s", "4.5 min", "32 h". */
export const long = (seconds: number) => {
  const [n, unit] = seconds < 59.5 ? [Math.round(seconds), 's'] : seconds < 3570 ? [seconds / 60, 'min'] : [seconds / 3600, 'h'];
  return `${n.toLocaleString('en', { maximumFractionDigits: n < 9.95 ? 1 : 0 })}\u00a0${unit}`;
};

/* A date stays on one line. */
const write = (o: Intl.DateTimeFormatOptions) => { const f = new Intl.DateTimeFormat('en-GB', { ...o, timeZone: 'UTC' }); return (day: string) => f.format(new Date(day)).replace(',', '').replaceAll(' ', '\u00a0'); };
/** "4 Jan" */
export const brief = write({ day: 'numeric', month: 'short' });
/** "4 January" */
export const date = write({ day: 'numeric', month: 'long' });
/** "Mon 4 January" */
export const full = write({ weekday: 'short', day: 'numeric', month: 'long' });
/** "Mon 4 Jan" */
export const weekday = write({ weekday: 'short', day: 'numeric', month: 'short' });

/** The viewer's own clock. */
export const clock = (at: number) => new Date(at).toLocaleTimeString('en', { hour: 'numeric', minute: '2-digit' }).replace(/\s/g, '\u00a0');
/** "at 2:05 PM", with the day when that was not today. */
export const moment = (at: number) => `at ${clock(at)}${new Date(at).toDateString() === new Date().toDateString() ? '' : ` on ${new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}`}`;
/** 154300 is 2:34.3. Cut, not rounded, as the game does it. */
export const lap = (ms: number) => {
  const t = Math.floor(ms / 100), s = Math.floor(t / 10), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, two = (n: number) => String(n).padStart(2, '0');
  return `${h ? `${h}:${two(m)}` : m}:${two(s % 60)}.${t % 10}`;
};
