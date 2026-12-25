import type { JSX } from 'preact';
const paths: Record<string, JSX.Element> = {
  menu: <path d="M4 7h16M4 12h16M4 17h10" />,
  again: <><path d="M20 12a8 8 0 1 1-2.6-5.9" /><path d="M20 3v5h-5" /></>,
  open: <><path d="M12 3 4 7.5v9L12 21l8-4.5v-9z" /><path d="M4 7.5 12 12l8-4.5M12 12v9" /></>,
  flag: <><path d="M6 21V4" /><path d="M6 4.5 19 9 6 13.5z" fill="currentColor" /></>,
  defuse: <><circle cx="12" cy="12" r="5" /><path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M18.4 5.6l-2.8 2.8M8.4 15.6l-2.8 2.8" /></>,
  hint: <><path d="M12 13v8" /><circle cx="12" cy="11" r="2" /><path d="M7.8 15.2a6 6 0 1 1 8.4 0" /><path d="M5 18a10 10 0 1 1 14 0" /></>,
  spread: <><rect x="9" y="9" width="6" height="6" rx="1" /><path d="M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5" /></>,
  close: <path d="M6 6l12 12M18 6 6 18" />,
  star: <path d="m12 3.5 2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.9l-5.2 2.8 1-5.9L3.500 9.700l5.900-.8z" />,
  lock: <><rect x="6" y="11" width="12" height="9" rx="2" /><path d="M8.500 11V8a3.500 3.500 0 0 1 7 0v3" /></>,
  share: <><path d="M12 15V4M8 7.500 12 3.500l4 4" /><path d="M6 12v7h12v-7" /></>,
  back: <><path d="M9 7 4 12l5 5" /><path d="M4 12h11a5 5 0 0 1 0 10" transform="translate(0 -3)" /></>,
};
export const Icon = ({ name }: { name: string }) => (
  <svg class={`icon icon-${name}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{paths[name]}</svg>
);
