import type { JSX } from 'preact';
import { DOTS } from '../render/glyphs';

/* Drawn on a 24 grid with square ends and solid shapes, to sit on the keys the way the original's symbols did. */
const paths: Record<string, JSX.Element> = {
  menu: <path d="M3 5h18v3H3zM3 10.5h18v3H3zM3 16h18v3H3z" />,
  open: <><path d="m12 2 9 4.7-9 4.7-9-4.7z" /><path d="m2.5 8.5 8.5 4.5v9.5L2.5 18z" opacity=".55" /><path d="M21.5 8.5 13 13v9.5l8.5-4.5z" opacity=".8" /></>,
  flag: <><path d="M4.5 2h3v20h-3z" /><path d="M7.5 2.5 21.5 9 7.5 15.5z" class="red" /></>,
  defuse: <><circle cx="12" cy="12" r="6.5" /><path d="M10.8 1.5h2.4v21h-2.4z" /><path d="M1.5 10.8h21v2.4h-21z" /><path d="m4.2 5.9 1.7-1.7 13.9 13.9-1.7 1.7z" /><path d="M18.1 4.2 19.8 5.9 5.9 19.8l-1.7-1.7z" /></>,
  hint: <path d="M7 8.5C7 5 9 3 12.2 3S17.5 5 17.5 8c0 4.2-4 4-4 7.5h-3.2c0-4.8 3.7-5 3.7-7.3 0-1.2-.7-2.2-1.9-2.2-1.3 0-2 1-2 2.5zM10.2 17.5h3.4V21h-3.4z" />,
  spread: <><path d="M9 9h6v6H9z" /><path d="M2 2h7L6.7 4.3l3 3L7.3 9.7l-3-3L2 9zM22 2v7l-2.3-2.3-3 3-2.4-2.4 3-3L15 2zM2 22v-7l2.3 2.3 3-3 2.4 2.4-3 3L9 22zM22 22h-7l2.3-2.3-3-3 2.4-2.4 3 3L22 15z" /></>,
  close: <path d="M6.2 3.8 12 9.6l5.8-5.8 2.4 2.4-5.8 5.8 5.8 5.8-2.4 2.4-5.8-5.8-5.8 5.8-2.4-2.4L9.6 12 3.8 6.2z" />,
  share: <path d="M12 2l6 6h-4v8h-4V8H6zM3 13h4v5h10v-5h4v9H3z" />,
  back: <path d="M10 3v5h5a6 6 0 0 1 0 13H6v-3.5h9a2.5 2.5 0 0 0 0-6h-5v5L2.5 9.8z" />,
  sound: <><path d="M2 8.5h5L13 3v18l-6-5.5H2z" /><path d="m15.5 8 1.8-1.8a8 8 0 0 1 0 11.6L15.5 16a5.5 5.5 0 0 0 0-8z" /></>,
  mute: <><path d="M2 8.5h5L13 3v18l-6-5.5H2z" /><path d="m15 9.5 1.5-1.5 2 2 2-2L22 9.5l-2 2.5 2 2.5-1.5 1.5-2-2-2 2-1.5-1.5 2-2.5z" /></>,
  race: <><path d="M4 2h3v20H4z" /><path d="M7 3h5v4H7zM12 7h5v4h-5zM17 3h4v4h-4zM7 11h5v4H7zM17 11h4v4h-4z" class="red" /><path d="M12 3h5v4h-5zM7 7h5v4H7zM17 7h4v4h-4zM12 11h5v4h-5z" opacity=".35" /></>,
  lock: <path d="M5 10h2V7a5 5 0 0 1 10 0v3h2v11H5zM10 10h4V7a2 2 0 0 0-4 0z" />,
  chart: <path d="M3 13h4.5v8H3zM9.8 3h4.5v18H9.8zM16.5 8H21v13h-4.5z" />,
  dials: <path d="M4 3h3v7h2v4H2v-4h2zM4 16h3v5H4zM10.5 3h3v11h2v4h-7v-4h2zM10.5 20h3v1.5h-3zM17 3h3v2h2v4h-7V5h2zM17 11h3v10h-3z" />,
};
export const Icon = ({ name }: { name: string }) => <svg class={`icon icon-${name}`} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">{paths[name]}</svg>;

// ------------------------------------------------------------------ the face

export type Mood = 'fine' | 'tense' | 'dead' | 'cool';

/** The original kept a yellow face between its counters. This one is a cube. */
export const Face = ({ mood }: { mood: Mood }) => (
  <svg class="face" viewBox="0 0 40 40" aria-hidden="true">
    <path fill="#ffe873" d="M2 2h36l-5 5H7v26l-5 5z" /><path fill="#b98a00" d="M38 38H2l5-5h26V7l5-5z" /><path fill="#ffd60a" d="M7 7h26v26H7z" />
    <g fill="#17191b">
      {mood === 'fine' && <><path d="M12 13h4v5h-4zM24 13h4v5h-4z" /><path d="M11 22h3v3h12v-3h3v4l-2 2H13l-2-2z" /></>}
      {mood === 'tense' && <><path d="M12 11h4v6h-4zM24 11h4v6h-4z" /><path d="M16 21h8v8h-8z" /></>}
      {mood === 'dead' && <><path d="m10.5 12.5 1.5-1.5 2.2 2.2 2.2-2.2 1.5 1.5-2.2 2.2 2.2 2.2-1.5 1.5-2.2-2.2-2.2 2.2-1.5-1.5 2.2-2.2zM22 12.5l1.5-1.5 2.2 2.2 2.2-2.2 1.5 1.5-2.2 2.2 2.2 2.2-1.5 1.5-2.2-2.2-2.2 2.2-1.5-1.5 2.2-2.2z" /><path d="M11 29v-4l2-2h14l2 2v4h-3v-3H14v3z" /></>}
      {mood === 'cool' && <><path d="M7 11h26v3h-3v4l-1.5 1.5h-5L22 18v-4h-4v4l-1.5 1.5h-5L10 18v-4H7z" /><path d="M12 23h3v2h10v-2h3v3.5L26.5 28h-13L12 26.5z" /></>}
    </g>
  </svg>
);

// ------------------------------------------------------------------ red digits

const SEG = ['M1.6 .8h8.8L7.9 3.7H4.1z', 'M11.2 1.6v7.6L10 9.6 8.3 8.2V4.5z', 'M11.2 18.4v-7.6L10 10.4l-1.7 1.4v3.7z', 'M1.6 19.2h8.8L7.9 16.3H4.1z', 'M.8 18.4v-7.6l1.2-.4 1.7 1.4v3.7z', 'M.8 1.6v7.6l1.2.4 1.7-1.4V4.5z', 'M2.7 10l1.5-1.4h3.6L9.3 10l-1.5 1.4H4.2z'];
const LIT: Record<string, string> = { 0: '012345', 1: '12', 2: '01346', 3: '01236', 4: '1256', 5: '02356', 6: '023456', 7: '012', 8: '0123456', 9: '012356', '-': '6', ' ': '' };

/** Seven-segment counter. Text for screen readers comes from whoever uses it. */
export const Led = ({ text }: { text: string }) => {
  let x = 0;
  const parts = [...text].map((ch, k) => {
    const at = x;
    x += ch === ':' ? 5 : 13;
    return ch === ':'
      ? <path key={k} class="lit" d={`M${at + 0.5} 5h2.5v2.5h-2.5zM${at + 0.5} 12.5h2.5V15h-2.5z`} />
      : <g key={k} transform={`translate(${at} 0)`}>{SEG.map((d, s) => <path key={s} d={d} class={LIT[ch]?.includes(String(s)) ? 'lit' : 'dim'} />)}</g>;
  });
  return <span class="led" aria-hidden="true"><svg viewBox={`-1 0 ${x + 1} 20`} style={{ width: `${(x + 1) * 1.45}px` }}>{parts}</svg></span>;
};

/** The name, with a flag planted where the i should be. */
export const Wordmark = () => (
  <h1 class="wordmark" aria-label="Determine">
    <span aria-hidden="true">determ<svg viewBox="0 0 50 100"><path d="M0 41h19v59H0z" /><path d="M0 0v34L50 17z" class="red" /></svg>ne</span>
  </h1>
);

/** A number the way the board draws it. */
export function Digit({ n }: { n: number }) {
  const d = DOTS[n]!.map((row, y) => [...row].map((dot, x) => (dot === '#' ? `M${x} ${y}h1v1h-1z` : '')).join('')).join('');
  return <svg class="digit" viewBox={`0 0 ${DOTS[n]![0]!.length} 10`} role="img" aria-label={String(n)}><path d={d} /></svg>;
}
