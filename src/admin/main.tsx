import '@fontsource-variable/archivo/wdth.css';
import './admin.css';
import { render } from 'preact';
import { Page } from './Page';
import { arrive, state, refresh } from './desk';

const STALE = 60_000, OLD = 5 * STALE;

render(<Page />, document.getElementById('desk')!);
void arrive();
/** Looked at again, or left standing on a desk: either way the numbers are of now. */
const renew = (age: number) => { if (!document.hidden && !state.value.busy && state.value.door === 'open' && Date.now() - state.value.at > age) void refresh(); };
document.addEventListener('visibilitychange', () => renew(STALE));
setInterval(() => renew(OLD), STALE);
// It runs, so recover.js can start counting from nothing next time.
try { sessionStorage.removeItem('mastermine.tries'); } catch { /* fine */ }
