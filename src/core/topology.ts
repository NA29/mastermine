export type Dims = readonly [number, number, number];

export const SHAPES = [
  'block', 'shell', 'sphere', 'diamond', 'pyramid', 'ring', 'cross', 'wave', 'hourglass', 'stairs', 'mushroom', 'arch',
] as const;
export type ShapeId = (typeof SHAPES)[number];

export const SHAPE_NAMES: Record<ShapeId, string> = {
  block: 'Block', shell: 'Hollow', sphere: 'Sphere', diamond: 'Diamond', pyramid: 'Pyramid', ring: 'Ring',
  cross: 'Cross', wave: 'Wave', hourglass: 'Hourglass', stairs: 'Stairs', mushroom: 'Mushroom', arch: 'Arch',
};

/**
 * Avoid limbs exactly two cubes thick: the pair across them would touch the same cubes, and no logic can
 * tell such twins apart. One thick is fine, three or more is fine.
 *
 * u, v, w are cell centres mapped to -1..1 along each axis.
 */
type Test = (u: number, v: number, w: number, x: number, y: number, z: number, d: Dims) => boolean;

const tests: Record<ShapeId, Test> = {
  block: () => true,
  shell: (_u, _v, _w, x, y, z, d) =>
    x === 0 || y === 0 || z === 0 || x === d[0] - 1 || y === d[1] - 1 || z === d[2] - 1,
  sphere: (u, v, w) => u * u + v * v + w * w <= 1.02,
  diamond: (u, v, w) => Math.abs(u) + Math.abs(v) + Math.abs(w) <= 1.22,
  pyramid: (u, _v, w, _x, y, _z, d) => Math.max(Math.abs(u), Math.abs(w)) <= 1 - y / d[1] + 0.001,
  ring: (u, v, w) => {
    const r = Math.hypot(u, w) - 0.66;
    return r * r + v * v * 0.12 <= 0.12;
  },
  cross: (u, v, w) => +(Math.abs(u) < 0.42) + +(Math.abs(v) < 0.42) + +(Math.abs(w) < 0.42) >= 2,
  wave: (u, v) => Math.abs(v - 0.42 * Math.sin(u * Math.PI)) <= 0.52,
  hourglass: (u, v, w) => Math.max(Math.abs(u), Math.abs(w)) <= 0.3 + Math.abs(v) * 0.75,
  stairs: (_u, _v, _w, x, y, _z, d) => y / d[1] <= x / d[0] + 0.001,
  mushroom: (u, v, w) => (v > -0.05 ? u * u + w * w + v * v <= 1.04 : Math.max(Math.abs(u), Math.abs(w)) < 0.51),
  arch: (u, v, _w, _x, _y, _z, d) => Math.hypot(u, (v + 1) / 2) > 1 - (d[0] >= 7 ? 6 : 2) / d[0] + 0.01,
};

/** Which cells exist, and who touches whom. Immutable once built. */
export interface Topology {
  readonly dims: Dims;
  readonly shape: ShapeId;
  /** dims product; cell index = x + nx * (y + ny * z). */
  readonly size: number;
  readonly present: Uint8Array;
  /** Indices of present cells, ascending. */
  readonly cells: readonly number[];
  readonly neighbors: readonly (readonly number[])[];
}

const cache = new Map<string, Topology>();

export function topology(shape: ShapeId, dims: Dims): Topology {
  const key = shape + dims.join('x');
  const hit = cache.get(key);
  if (hit) return hit;

  const [nx, ny, nz] = dims;
  const size = nx * ny * nz;
  const present = new Uint8Array(size);
  const cells: number[] = [];
  const at = (p: number, n: number) => (n === 1 ? 0 : (2 * p + 1) / n - 1);
  for (let z = 0, i = 0; z < nz; z++)
    for (let y = 0; y < ny; y++)
      for (let x = 0; x < nx; x++, i++)
        if (tests[shape](at(x, nx), at(y, ny), at(z, nz), x, y, z, dims)) {
          present[i] = 1;
          cells.push(i);
        }

  const neighbors: number[][] = Array.from({ length: size }, () => []);
  for (const i of cells) {
    const [x, y, z] = coords(i, dims);
    for (let dz = -1; dz <= 1; dz++)
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const X = x + dx, Y = y + dy, Z = z + dz;
          if ((dx || dy || dz) && X >= 0 && Y >= 0 && Z >= 0 && X < nx && Y < ny && Z < nz) {
            const j = X + nx * (Y + ny * Z);
            if (present[j]) neighbors[i]!.push(j);
          }
        }
  }
  const topo: Topology = { dims, shape, size, present, cells, neighbors };
  if (cache.size > 24) cache.clear();
  cache.set(key, topo);
  return topo;
}

export function coords(i: number, d: Dims): [number, number, number] {
  const x = i % d[0];
  const r = (i - x) / d[0];
  const y = r % d[1];
  return [x, y, (r - y) / d[1]];
}
