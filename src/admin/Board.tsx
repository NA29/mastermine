import { useEffect, useRef, useState } from 'preact/hooks';
import { board, state, strike, words } from './desk';
import { later } from './figures';
import { full, lap, num } from './say';
import type { OwnerBoard } from './wire';

type Row = OwnerBoard['rows'][number];
/** Rows shown before "Show all", and the days a board is kept by the server. */
const SOME = 10, KEPT = 60;
/** A second tap this soon was meant for the key that stood there before. */
const TWICE = 500, HOUR = 3_600_000;
const utc = (at: number) => new Date(at).toISOString().slice(0, 10);
/** Boards go by the date where the player is, so "today" is the viewer's own. */
const here = () => { const d = new Date(); return utc(d.getTime() - d.getTimezoneOffset() * 60_000); };

/** What the owner can take off, and the question asked first. */
function Remove({ row, day, onWork, onDone }: { row: Row; day: string; onWork: (on: boolean) => void; onDone: (whole: boolean, changed: number) => void }) {
  const [asking, setAsking] = useState<'name' | 'time' | null>(null), [busy, setBusy] = useState(false), [bad, setBad] = useState('');
  const no = useRef<HTMLButtonElement>(null), name = useRef<HTMLButtonElement>(null), time = useRef<HTMLButtonElement>(null), was = useRef<'name' | 'time' | null>(null), since = useRef(0);
  // Focus goes to the answer that does no harm, and back to where it came from.
  useEffect(() => {
    if (asking) no.current?.focus();
    else if (was.current) (was.current === 'name' ? name : time).current?.focus();
    was.current = asking;
  }, [asking]);
  const ask = (what: 'name' | 'time') => { since.current = performance.now(); setAsking(what); };
  const go = async () => {
    // A time that is gone does not come back.
    if (busy || performance.now() - since.current < TWICE) return;
    setBusy(true); setBad(''); onWork(true);
    try { onDone(asking === 'time', (await strike(day, row.id, asking === 'time')).changed); } catch (e) { setBad(words(e)); setBusy(false); } finally { onWork(false); }
  };
  // Neither answer is ever switched off, which would drop the focus.
  const cancel = () => { if (!busy) { setAsking(null); setBad(''); } };
  const who = `${row.name || 'no name'}, place ${row.place}`;
  if (asking) return (
    <div class="acts" role="group" aria-label={`Remove the ${asking} of ${who}?`} onKeyDown={(e) => { if (e.key === 'Escape') cancel(); }}>
      <span role={bad ? 'alert' : undefined}>{bad ? `Not removed. ${bad}` : `Remove ${asking}?`}</span>
      <button class="key small" ref={no} aria-disabled={busy} onClick={cancel}>{bad ? 'Cancel' : 'No'}</button>
      <button class="key small red" aria-disabled={busy} onClick={() => void go()}>{bad ? 'Try again' : 'Yes'}</button>
    </div>
  );
  return (
    <div class="acts">
      {row.name && <button class="key small" ref={name} aria-label={`Remove name: ${who}`} onClick={() => ask('name')}>Remove name</button>}
      <button class="key small" ref={time} aria-label={`Remove time: ${who}`} onClick={() => ask('time')}>Remove time</button>
    </div>
  );
}

export function Board({ first }: { first: string | null }) {
  // null follows today, also past midnight.
  const [pick, setPick] = useState<string | null>(null), [got, setGot] = useState<OwnerBoard | null>(null), [bad, setBad] = useState(''), [busy, setBusy] = useState(true);
  const [work, setWork] = useState(false), [all, setAll] = useState(false), [note, setNote] = useState(''), [again, setAgain] = useState(0), said = useRef<HTMLParagraphElement>(null);
  // The next day begins in the east while this one is still on here.
  const today = here(), newest = utc(Date.now() + 14 * HOUR), last = later(utc(Date.now()), 1 - KEPT), begun = first && first < today ? first : today, oldest = begun > last ? begun : last;
  const day = pick ?? today, { round } = state.value;
  useEffect(() => {
    let gone = false;
    setBusy(true);
    board(day).then((b) => { if (!gone) { setGot(b); setBad(''); setBusy(false); } }, (e: unknown) => { if (!gone) { setBad(words(e)); setBusy(false); } });
    return () => { gone = true; };
  }, [day, round, again]);
  // A removal under way belongs to the day on screen.
  const can = (n: number) => !work && (n < 0 ? day > oldest : day < newest);
  const go = (n: number) => { if (!can(n)) return; const to = later(day, n); setPick(to === today ? null : to); setAll(false); setNote(''); setBad(''); };
  const done = (whole: boolean, changed: number) => {
    setNote(!changed ? 'That was already gone.' : whole ? 'Time removed.' : 'Name removed.');
    setAgain((n) => n + 1);
    said.current?.focus();
  };
  // Rows of another day stay in place, faded, until the new ones are in: nothing jumps. If they do not come, they go.
  const old = got && got.day !== day, rows = got && !(old && bad) ? got.rows : null;
  return (
    <section class="panel">
      <div class="head">
        <h2>Leaderboard</h2>
        <div class="stepper" role="group" aria-label="Day">
          <button class="key" aria-label="Day before" aria-disabled={!can(-1)} onClick={() => go(-1)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16 4v16L6 12z" /></svg></button>
          <span aria-live="polite">{day === today ? 'Today' : full(day)}</span>
          <button class="key" aria-label="Day after" aria-disabled={!can(1)} onClick={() => go(1)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 4v16l10-8z" /></svg></button>
        </div>
      </div>
      <p class="about" role="status" tabIndex={-1} ref={said}>{note && `${note} `}{day > today && 'Already begun further east. '}{bad ? '' : got && !old ? `${num(got.tried)} tried, ${num(got.cleared)} cleared` : 'Loading'}</p>
      {bad && <p class="alarm" role="alert">{bad} <button class="link" onClick={() => setAgain((n) => n + 1)}>Try again</button></p>}
      {rows && (rows.length ? <ol class="ranks" aria-busy={busy} data-old={old} inert={!!old}>
        {rows.slice(0, all ? undefined : SOME).map((r) => (
          <li key={`${got!.day} ${r.id} ${r.name}`} data-id={r.id}>
            <span class="place">{r.place}</span><span class="who">{r.name || <i>No name</i>}</span><span class="lap">{lap(r.ms)}</span>
            <Remove row={r} day={got!.day} onWork={setWork} onDone={done} />
          </li>
        ))}
      </ol> : <p class="empty" data-old={old}>Nobody has cleared it.</p>)}
      {rows && rows.length > SOME && !all && <button class="key more" onClick={() => setAll(true)}>Show all {rows.length}</button>}
    </section>
  );
}
