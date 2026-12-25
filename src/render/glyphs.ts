import { DataTexture, LinearFilter, RedFormat, UnsignedByteType } from 'three';

export const ATLAS_COLS = 6, ATLAS_ROWS = 5;
const CELL = 96, RADIUS = 14;

/** One-dimensional squared distance transform (Felzenszwalb & Huttenlocher). */
function edt1d(f: Float64Array, n: number, d: Float64Array, v: Int32Array, z: Float64Array) {
  v[0] = 0; z[0] = -1e20; z[1] = 1e20;
  for (let q = 1, k = 0; q < n; q++) {
    let s: number;
    do {
      const r = v[k]!;
      s = (f[q]! - f[r]! + q * q - r * r) / (q - r) / 2;
    } while (s <= z[k]! && --k > -1);
    k++;
    v[k] = q; z[k] = s; z[k + 1] = 1e20;
  }
  for (let q = 0, k = 0; q < n; q++) {
    while (z[k + 1]! < q) k++;
    const r = v[k]!;
    d[q] = f[r]! + (q - r) * (q - r);
  }
}

function edt(grid: Float64Array, n: number) {
  const f = new Float64Array(n), d = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
  for (let x = 0; x < n; x++) {
    for (let y = 0; y < n; y++) f[y] = grid[y * n + x]!;
    edt1d(f, n, d, v, z);
    for (let y = 0; y < n; y++) grid[y * n + x] = d[y]!;
  }
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) f[x] = grid[y * n + x]!;
    edt1d(f, n, d, v, z);
    for (let x = 0; x < n; x++) grid[y * n + x] = Math.sqrt(d[x]!);
  }
}

/** Drawn dot by dot after the digits of the original, three dots to an upright and two to a bar. */
export const DOTS = [
  '.######. ######## ###..### ###..### ###..### ###..### ###..### ###..### ######## .######.',
  '..###. .####. #####. ..###. ..###. ..###. ..###. ..###. ###### ######',
  '#######. ######## .....### .....### ..#####. .#####.. ###..... ###..... ######## ########',
  '#######. ######## .....### .....### ..#####. ..#####. .....### .....### ######## #######.',
  '..###.### ..###.### .###..### .###..### ######### ######### ......### ......### ......### ......###',
  '######## ######## ###..... ###..... #######. ######## .....### .....### ######## #######.',
  '.######. #######. ###..... ###..... #######. ######## ###..### ###..### ######## .######.',
  '######## ######## .....### .....### ....###. ....###. ...###.. ...###.. ..###... ..###...',
  '.######. ######## ###..### ###..### .######. .######. ###..### ###..### ######## .######.',
  '.######. ######## ###..### ###..### ######## .####### .....### .....### .####### .######.',
].map((d) => d.split(' '));
const DOT = 4, SMALL = 3.2;

function digits(g: CanvasRenderingContext2D, n: number) {
  const ds = [...String(n)].map((c) => DOTS[+c]!), u = n > 9 ? SMALL : DOT;
  let x = (CELL - u * (ds.reduce((w, d) => w + d[0]!.length + 1, -1))) / 2;
  // One path, so that neighbouring dots leave no seam.
  g.beginPath();
  for (const d of ds) {
    d.forEach((row, j) => [...row].forEach((dot, i) => dot === '#' && g.rect(x + i * u, CELL / 2 + (j - 5) * u, u, u)));
    x += (d[0]!.length + 1) * u;
  }
  g.fill();
}

/** Signed distance atlas of the numbers 0..26, so they stay crisp at any zoom. */
export function numberAtlas(): DataTexture {
  const c = document.createElement('canvas');
  c.width = c.height = CELL;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  const W = CELL * ATLAS_COLS, H = CELL * ATLAS_ROWS;
  const out = new Uint8Array(W * H);
  const inside = new Float64Array(CELL * CELL), outside = new Float64Array(CELL * CELL);
  for (let n = 0; n <= 26; n++) {
    g.clearRect(0, 0, CELL, CELL);
    digits(g, n);
    const px = g.getImageData(0, 0, CELL, CELL).data;
    for (let i = 0; i < CELL * CELL; i++) {
      const a = px[i * 4 + 3]! / 255;
      outside[i] = a === 1 ? 0 : a === 0 ? 1e20 : Math.max(0, 0.5 - a) ** 2;
      inside[i] = a === 1 ? 1e20 : a === 0 ? 0 : Math.max(0, a - 0.5) ** 2;
    }
    edt(outside, CELL);
    edt(inside, CELL);
    const ox = (n % ATLAS_COLS) * CELL, oy = Math.floor(n / ATLAS_COLS) * CELL;
    for (let y = 0; y < CELL; y++)
      for (let x = 0; x < CELL; x++) {
        const i = y * CELL + x;
        const d = outside[i]! - inside[i]!;
        out[(oy + y) * W + ox + x] = Math.max(0, Math.min(255, 255 * (0.75 - d / RADIUS)));
      }
  }
  const t = new DataTexture(out, W, H, RedFormat, UnsignedByteType);
  t.minFilter = t.magFilter = LinearFilter;
  t.needsUpdate = true;
  return t;
}
