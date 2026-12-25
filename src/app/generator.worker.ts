import type { BoardSpec } from '../core/game';
import { generate } from '../core/generator';
import { topology } from '../core/topology';

self.onmessage = (e: MessageEvent<{ id: number; spec: BoardSpec; start: number }>) => {
  const { id, spec, start } = e.data;
  self.postMessage({ id, layout: generate(topology(spec.shape, spec.dims), spec, start) });
};
