import type { BoardSpec } from '../core/game';
import { generate, type Layout } from '../core/generator';
import { topology } from '../core/topology';

let worker: Worker | null | undefined;
let next = 0;
let pending: { id: number; spec: BoardSpec; start: number; done: (l: Layout) => void } | null = null;

const local = (spec: BoardSpec, start: number) => generate(topology(spec.shape, spec.dims), spec, start);

function boot() {
  if (worker !== undefined) return;
  try {
    worker = new Worker(new URL('./generator.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (e: MessageEvent<{ id: number; layout: Layout }>) => {
      if (pending?.id !== e.data.id) return;
      const { done } = pending;
      pending = null;
      done(e.data.layout);
    };
    worker.onerror = () => { worker = null; fallback(); };
  } catch { worker = null; }
}
/** No workers here: do it on this thread, once the page has had a chance to draw. */
function fallback() {
  const p = pending;
  if (p) setTimeout(() => { if (pending === p) { pending = null; p.done(local(p.spec, p.start)); } }, 30);
}

/**
 * Lay mines off the main thread. Only the latest request counts: a newer one drops whatever is still being
 * worked out, and an answer is never cut short, so the same seed always gives the same board.
 */
export function layOut(spec: BoardSpec, start: number): Promise<Layout> {
  if (pending && worker) { worker.terminate(); worker = undefined; }
  boot();
  return new Promise((done) => {
    pending = { id: next++, spec, start, done };
    if (worker) worker.postMessage({ id: pending.id, spec, start });
    else fallback();
  });
}
boot();
