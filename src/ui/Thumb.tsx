import { coords, topology, type Dims, type ShapeId } from '../core/topology';

const cache = new Map<string, { d: [string, string, string]; box: string }>();

/** An isometric drawing of a shape, as three paths: tops, left faces, right faces. */
function draw(shape: ShapeId, dims: Dims) {
  const key = shape + dims.join();
  const hit = cache.get(key);
  if (hit) return hit;
  const t = topology(shape, dims);
  const [nx, ny, nz] = dims;
  // Hollow looks like any block from outside, so its near corner is cut away.
  const cut = (x: number, y: number, z: number) => shape === 'shell' && x >= nx / 2 && y >= ny / 2 && z >= nz / 2;
  const has = (x: number, y: number, z: number) => !cut(x, y, z) && x >= 0 && y >= 0 && z >= 0 && x < nx && y < ny && z < nz && t.present[x + nx * (y + ny * z)];
  const C = 0.866;
  const pt = (x: number, y: number, z: number) => [(x - z) * C, (x + z) * 0.5 - y] as const;
  const d: [string, string, string] = ['', '', ''];
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const quad = (face: 0 | 1 | 2, ps: (readonly [number, number])[]) => {
    for (const [x, y] of ps) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    d[face] += 'M' + ps.map(([x, y]) => `${x.toFixed(2)} ${y.toFixed(2)}`).join('L') + 'Z';
  };
  // Hidden from this angle if anything stands along the diagonal towards the viewer.
  const covered = (x: number, y: number, z: number) => { for (let k = 0; k < nx + ny + nz; k++) if (has(x + k, y + k, z + k)) return true; return false; };
  for (const i of t.cells) {
    const [x, y, z] = coords(i, dims);
    if (cut(x, y, z)) continue;
    if (!covered(x, y + 1, z) ) quad(0, [pt(x, y + 1, z), pt(x + 1, y + 1, z), pt(x + 1, y + 1, z + 1), pt(x, y + 1, z + 1)]);
    if (!covered(x, y, z + 1)) quad(1, [pt(x, y + 1, z + 1), pt(x + 1, y + 1, z + 1), pt(x + 1, y, z + 1), pt(x, y, z + 1)]);
    if (!covered(x + 1, y, z)) quad(2, [pt(x + 1, y + 1, z), pt(x + 1, y + 1, z + 1), pt(x + 1, y, z + 1), pt(x + 1, y, z)]);
  }
  const s = Math.max(x1 - x0, y1 - y0) + 0.4;
  const out = { d, box: `${((x0 + x1 - s) / 2).toFixed(2)} ${((y0 + y1 - s) / 2).toFixed(2)} ${s.toFixed(2)} ${s.toFixed(2)}` };
  cache.set(key, out);
  return out;
}

export function Thumb({ shape, dims = [7, 7, 7] }: { shape: ShapeId; dims?: Dims }) {
  const { d, box } = draw(shape, dims);
  return (
    <svg class="thumb" viewBox={box} aria-hidden="true">
      <path class="t" d={d[0]} /><path class="l" d={d[1]} /><path class="r" d={d[2]} />
    </svg>
  );
}
