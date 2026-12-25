import type { BoardSpec } from '../core/game';
import { generate, type Layout } from '../core/generator';
import { topology } from '../core/topology';

let worker: Worker | null | undefined;
let next = 0;
const waiting = new Map<number, (l: Layout) => void>();

const local = (spec: BoardSpec, start: number) => generate(topology(spec.shape, spec.dims), spec, start);

function boot() {
  if (worker !== undefined) return;
  try {
    worker = new Worker(new URL('./generator.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (e: MessageEvent<{ id: number; layout: Layout }>) => {
      waiting.get(e.data.id)?.(e.data.layout);
      waiting.delete(e.data.id);
    };
    worker.onerror = () => { worker = null; };
  } catch { worker = null; }
}

/** Lay mines off the main thread. Falls back to doing it here if workers are unavailable. */
export function layOut(spec: BoardSpec, start: number): Promise<Layout> {
  boot();
  if (!worker) return Promise.resolve(local(spec, start));
  const id = next++;
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      if (waiting.delete(id)) { worker?.terminate(); worker = undefined; resolve(local({ ...spec, noGuess: false }, start)); }
    }, 8000);
    waiting.set(id, (l) => { clearTimeout(timer); resolve(l); });
    worker!.addEventListener('error', () => { if (waiting.delete(id)) { clearTimeout(timer); resolve(local(spec, start)); } }, { once: true });
    worker!.postMessage({ id, spec, start });
  });
}
boot();
