/* The film: every picture is a pure function of time, so each one can be the average of many moments inside its
   exposure. That gives real motion blur, and with the lens and the lamps moved a little each time, real depth of
   field, soft shadows and soft light in the corners. */
import '@fontsource-variable/archivo/wdth.css';
import {
  AdditiveBlending, BoxGeometry, CanvasTexture, Color, CylinderGeometry, DirectionalLight, DynamicDrawUsage, FloatType, HalfFloatType, IcosahedronGeometry,
  InstancedMesh, LinearFilter, LinearMipmapLinearFilter, LinearSRGBColorSpace, Matrix4, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, NoBlending, NoToneMapping, OrthographicCamera, PCFShadowMap,
  PerspectiveCamera, PlaneGeometry, PMREMGenerator, PointLight, Quaternion, Scene, ShaderMaterial, ShadowMaterial, SphereGeometry, SRGBColorSpace, Vector2, Vector3, WebGLRenderer, WebGLRenderTarget,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { coords, topology } from '/src/core/topology.ts';
import { DOTS } from '/src/render/glyphs.ts';
import { THEMES } from '/src/render/themes.ts';
import { AT, B, LONG } from './beats.js';

const q = new URLSearchParams(location.search), tall = q.has('tall'), W = tall ? 1080 : 1920, H = tall ? 1920 : 1080;

// -------------------------------------------------------------------- small tools
const { PI, abs, cos, exp, floor, hypot, max, min, sin, sqrt } = Math;
const clamp = (x, a = 0, b = 1) => max(a, min(b, x)), mix = (a, b, k) => a + (b - a) * k, part = (t, a, b) => clamp((t - a) / (b - a));
const soft = (k) => k * k * k * (k * (k * 6 - 15) + 10), quick = (k) => (k >= 1 ? 1 : 1 - 2 ** (-10 * k)), late = (k) => k ** 3;
const pop = (k) => (k <= 0 ? 0 : k >= 1 ? 1 : 1 + 2.4 * (k - 1) ** 3 + 1.4 * (k - 1) ** 2);
/** A push that rings out: 0 before, then swings around 0. */
const ring = (t, speed = 26, fade = 9) => (t < 0 ? 0 : exp(-fade * t) * sin(speed * t));
const h = (i, k = 0) => { const x = sin(i * 127.1 + k * 311.7 + 17.3) * 43758.5453; return x - floor(x); };
const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z), Y = V(0, 1, 0), X = V(1, 0, 0), Z = V(0, 0, 1), I = new Quaternion();
const lin = (c) => new Color(c);
const random = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let x = Math.imul(seed ^ (seed >>> 15), 1 | seed); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
export const events = (window.events = []);
const hear = (beat, kind, v = 0, pan = 0) => events.push({ t: beat * B, kind, v, pan });

// -------------------------------------------------------------------- the picture
const gl = new WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
gl.setPixelRatio(1); gl.setSize(W, H); document.body.append(gl.domElement);
gl.toneMapping = NoToneMapping; gl.outputColorSpace = LinearSRGBColorSpace; gl.autoClear = false;
gl.shadowMap.enabled = true; gl.shadowMap.type = PCFShadowMap;
const target = (type, depth) => new WebGLRenderTarget(W, H, { type, depthBuffer: depth, minFilter: LinearFilter, magFilter: LinearFilter, generateMipmaps: false });
const one = target(HalfFloatType, true), words = target(HalfFloatType, false), sum = target(FloatType, false), wordSum = target(FloatType, false), half = [target(HalfFloatType, false), target(HalfFloatType, false)];

const world = new Scene(), eye = new PerspectiveCamera(26, W / H, 0.5, 200);
const room = new PMREMGenerator(gl); world.environment = room.fromScene(new RoomEnvironment(), 0.04).texture; world.environmentIntensity = 0.3;
const lamp = (power, size) => {
  const l = new DirectionalLight('#fff', power);
  l.castShadow = true; l.shadow.mapSize.set(size, size); l.shadow.camera.near = 1; l.shadow.camera.far = 90; l.shadow.bias = -0.0006; l.shadow.normalBias = 0.02; l.shadow.radius = 1.4;
  world.add(l, l.target); return l;
};
const key = lamp(1.75, 2048), dome = lamp(1.25, 1536);
const rim = new DirectionalLight('#fff', 0.6); world.add(rim, rim.target);
const fire = new PointLight('#ff9a3c', 0, 0, 1.6); world.add(fire);

const back = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({
  depthTest: false, depthWrite: false, uniforms: { a: { value: new Color() }, b: { value: new Color() }, r: { value: W / H }, at: { value: new Vector2() } },
  vertexShader: 'varying vec2 v; void main(){ v = position.xy; gl_Position = vec4(position.xy, 1., 1.); }',
  fragmentShader: 'varying vec2 v; uniform vec3 a, b; uniform float r; uniform vec2 at; void main(){ vec2 p = (v - at) * vec2(max(r, 1.), max(1. / r, 1.)) / 1.9; gl_FragColor = vec4(mix(a, b, smoothstep(0., 1., length(p))), 1.); }',
}));
back.frustumCulled = false; back.renderOrder = -10; world.add(back);
const floorMat = new ShadowMaterial({ opacity: 0.3 }), ground = new Mesh(new PlaneGeometry(300, 300).rotateX(-PI / 2), floorMat);
ground.receiveShadow = true; ground.renderOrder = -5; floorMat.depthWrite = false; world.add(ground);

const plastic = (o) => new MeshPhysicalMaterial({ roughness: 0.42, metalness: 0, clearcoat: 0.35, clearcoatRoughness: 0.25, ...o });
class Many {
  constructor(geometry, material, most, shadow = true) {
    this.mesh = new InstancedMesh(geometry, material, most); this.most = most;
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage); this.mesh.frustumCulled = false;
    this.mesh.castShadow = this.mesh.receiveShadow = shadow; this.mesh.setColorAt(0, new Color());
    world.add(this.mesh); this.n = 0;
  }
  add(p, r, s, c) {
    if (this.n >= this.most) return;
    const z = typeof s === 'number' ? S.set(s, s, s) : s;
    if (z.x < 0.002 || z.y < 0.002) return;
    this.mesh.setMatrixAt(this.n, M.compose(p, r, z)); this.mesh.setColorAt(this.n++, c);
  }
  done() { this.mesh.count = this.n; this.mesh.visible = this.n > 0; this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor.needsUpdate = true; this.n = 0; }
}
const M = new Matrix4(), S = V();

/** White flag on red, one on every face. */
const flagMap = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d');
  g.fillStyle = '#e4121c'; g.fillRect(0, 0, 512, 512); g.fillStyle = '#fff';
  g.fillRect(172, 118, 34, 280); g.beginPath(); g.moveTo(172, 118); g.lineTo(378, 200); g.lineTo(172, 282); g.fill();
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 16; return t;
})();
const box = new RoundedBoxGeometry(0.965, 0.965, 0.965, 4, 0.075);
const cubes = new Many(box, plastic(), 700), flags = new Many(box, plastic({ map: flagMap, roughness: 0.3, clearcoat: 0.6 }), 260);
const shards = new Many(new RoundedBoxGeometry(1, 1, 1, 1, 0.08), plastic(), 4000);
const mine = new Many(mergeGeometries([new IcosahedronGeometry(0.3, 12), ...[[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1], ...[-1, 1].flatMap((a) => [-1, 1].flatMap((b) => [-1, 1].map((c) => [a, b, c])))].map((d) =>
  new CylinderGeometry(0.03, 0.055, 0.16, 16).translate(0, 0.35, 0).applyQuaternion(new Quaternion().setFromUnitVectors(Y, V(...d).normalize())))].map((g) => { const f = g.index ? g.toNonIndexed() : g; return f; })), plastic({ roughness: 0.25, clearcoat: 1 }), 4);
const hot = new MeshBasicMaterial();
// Fire is brightest where one looks deepest into it.
hot.onBeforeCompile = (s) => {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 nn, vv;').replace('#include <project_vertex>', '#include <project_vertex>\nnn = normalize(mat3(modelViewMatrix) * mat3(instanceMatrix) * position); vv = normalize(-mvPosition.xyz);');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 nn, vv;').replace('#include <opaque_fragment>', 'float deep = clamp(dot(normalize(nn), normalize(vv)), 0., 1.); outgoingLight *= mix(vec3(.62, .3, .16), vec3(1.25, 1.3, 1.35), deep * deep);\n#include <opaque_fragment>');
};
const balls = new Many(new SphereGeometry(1, 32, 20), hot, 260, false);

/** The game's own digits, dot by dot, but solid. */
const DOT = 0.062;
const dots = (n, grow, deep, z) => {
  const d = DOTS[n], w = d[0].length, all = [];
  d.forEach((row, j) => [...row].forEach((c, i) => { if (c === '#') all.push(new BoxGeometry(DOT + grow, DOT + grow, deep).translate((i - w / 2 + 0.5) * DOT, (4.5 - j) * DOT, z)); }));
  return mergeGeometries(all);
};
const INK = ['', '#1238ff', '#0a8f2c', '#f0121d', '#3a22b8', '#a11018', '#008f93', '#15171a', '#5a6066'].map((c) => c && lin(c));
const digits = INK.map((c, n) => c && new Many(dots(n, 0.0004, 0.13, 0.02), plastic({ roughness: 0.35 }), 160));
const halos = INK.map((c, n) => c && new Many(dots(n, 0.034, 0.05, -0.05), plastic({ roughness: 0.6 }), 160));
const WHITE = lin('#ffffff'), facing = new Quaternion();
const digit = (n, p, s) => { if (n > 0 && n < 9 && s > 0.01) { digits[n].add(p, facing, s, INK[n]); halos[n].add(p, facing, s, WHITE); } };

/** A cube that breaks into eight, which fly off and shrink. */
const o1 = V(), r1 = new Quaternion(), a1 = V();
const burst = (p, c, age, id, force = 1, size = 0.47) => {
  if (age < 0 || age > 0.75) return;
  for (let k = 0; k < 8; k++) {
    const x = (k & 1) - 0.5, y = ((k >> 1) & 1) - 0.5, z = (k >> 2) - 0.5, f = (1 - exp(-5 * age)) * force, i = id * 8 + k;
    o1.set(p.x + x * 0.5 + (x * 3.4 + h(i, 1) - 0.5) * f, p.y + y * 0.5 + (y * 2.6 + 0.9 + h(i, 2) * 0.8) * f - 6 * age * age, p.z + z * 0.5 + (z * 3.4 + h(i, 3) - 0.5) * f);
    r1.setFromAxisAngle(a1.set(h(i, 4) - 0.5, h(i, 5) - 0.5, h(i, 6) - 0.5).normalize(), age * (5 + 8 * h(i, 7)));
    shards.add(o1, r1, size * (1 - (age / 0.75) ** 1.6) * mix(0.55, 1, h(i, 8)), c);
  }
};

// -------------------------------------------------------------------- what is on the boards
const N = 6, HALF = 2.5, FLOOR = -3;
/** The flat board: as many squares as the block has cubes, cut into six squares of six by six. */
const FW = tall ? 12 : 18, FD = tall ? 18 : 12;
const around = (i) => { const x = i % FW, z = floor(i / FW), all = []; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) if ((a || b) && x + a >= 0 && x + a < FW && z + b >= 0 && z + b < FD) all.push(i + a + b * FW); return all; };
const flood = (start, count, near) => { const far = new Map([[start, 0]]), todo = [start]; for (const i of todo) if (!count[i]) for (const j of near(i)) if (!far.has(j)) { far.set(j, far.get(i) + 1); todo.push(j); } return far; };
const lay = (cells, many, near, seed) => { const r = random(seed), deck = [...cells], m = new Set(); while (m.size < many) m.add(deck.splice(floor(r() * deck.length), 1)[0]); const count = []; for (const i of cells) count[i] = near(i).filter((j) => m.has(j)).length; return { m, count }; };

const flat = (() => {
  const cells = [...Array(FW * FD).keys()], spot = (u, v) => floor(u * FW) + FW * floor(v * FD);
  const s1 = tall ? spot(0.4, 0.25) : spot(0.24, 0.45), s2 = tall ? spot(0.6, 0.68) : spot(0.72, 0.5);
  for (let seed = 1; ; seed++) {
    const { m, count } = lay(cells, 34, around, seed);
    if (m.has(s1) || m.has(s2) || count[s1] || count[s2]) continue;
    const a = flood(s1, count, around), b = flood(s2, count, around);
    if (a.has(s2) || a.size < 32 || a.size > 62 || b.size < 48 || b.size > 80) continue;
    const middle = (i) => { const x = (i % FW) / FW, z = floor(i / FW) / FD; return abs(x - 0.5) < 0.36 && abs(z - 0.5) < 0.3; };
    const known = [...m].filter((i) => middle(i) && around(i).some((j) => a.has(j) && count[j]));
    const later = [...m].filter((i) => middle(i) && !known.includes(i) && around(i).some((j) => b.has(j) && count[j]));
    if (known.length < 3 || later.length < 2) continue;
    const open = [], flag = [];
    for (const i of a.keys()) open[i] = -9;
    flag[known[0]] = -9; flag[known[1]] = 1 * B; flag[later[0]] = 3 * B;
    for (const [i, d] of b) if (open[i] === undefined) open[i] = 2 * B + d * 0.034;
    return { m, count, open, flag, s2, hits: [[known[1], 1], [s2, 2], [later[0], 3]] };
  }
})();
hear(1, 'flag'); hear(2, 'click'); hear(3, 'flag');
[...new Set([...flat.open].filter((t) => t > 0).map((t) => +t.toFixed(4)))].forEach((t, k) => hear(t / B, 'pop', k));

// Which square of the flat board becomes which layer: the ones in the middle go first.
const parts = []; for (let c = 0; c < FW / 6; c++) for (let r = 0; r < FD / 6; r++) parts.push([c, r]);
const mid = ([c, r]) => V((c + 0.5) * 6 - FW / 2, 0, (r + 0.5) * 6 - FD / 2);
parts.sort((a, b) => mid(a).length() - mid(b).length() || a[1] - b[1] || a[0] - b[0]);
const landing = (s) => (AT.fold + (s + 1) * 0.5) * B;
for (let s = 0; s < 6; s++) { hear(landing(s) / B, 'thud', s); hear(landing(s) / B - 0.8, 'lift', s); }
const tiles = [];
parts.forEach((pt, s) => { const c = mid(pt), alongX = abs(c.x) >= abs(c.z), way = (alongX ? c.x : c.z) > 0 ? 1 : -1; for (let z = 0; z < 6; z++) for (let x = 0; x < 6; x++) tiles.push({ s, x, z, c, alongX, way, i: pt[0] * 6 + x + FW * (pt[1] * 6 + z), home: [alongX ? 5 - x : x, s, alongX ? z : 5 - z] }); });

/** The block that gets played: a wide opening from the near corner, and in it a 3 whose three mines can all be seen. */
const at = (x, y, z) => x + N * (y + N * z), cell = (i) => coords(i, [N, N, N]), place = (i, o = V()) => { const [x, y, z] = cell(i); return o.set(x - HALF, y - HALF, z - HALF); };
const block = (() => {
  const topo = topology('block', [N, N, N]), near = (i) => topo.neighbors[i], start = at(5, 5, 5), look = [0.66, 0.52, 0.66];
  const clear = (i, gone) => { const [x, y, z] = cell(i); for (let k = 0.5; k < 9; k += 0.25) { const X = Math.round(x + look[0] * k), Yy = Math.round(y + look[1] * k), Zz = Math.round(z + look[2] * k); if (max(X, Yy, Zz) > 5) return true; const j = at(X, Yy, Zz); if (j !== i && !gone.has(j)) return false; } return true; };
  let best = null;
  for (let seed = 1; seed < 6000; seed++) {
    const { m, count } = lay(topo.cells, 24, near, seed);
    if (m.has(start) || count[start]) continue;
    const gone = flood(start, count, near);
    if (gone.size < 74 || gone.size > 108) continue;
    for (const p of gone.keys()) {
      if (count[p] !== 3) continue;
      const [x, y, z] = cell(p), mines = near(p).filter((j) => m.has(j)); if (min(x, y, z) < 1 || max(x, y, z) > 4) continue;
      const seen = mines.filter((j) => clear(j, gone)).length, rest = near(p).filter((j) => !gone.has(j)), left = rest.length;
      const hides = rest.filter((j) => { const c = cell(j); return (c[0] - x) * look[0] + (c[1] - y) * look[1] + (c[2] - z) * look[2] > 0.1; }).length;
      const score = seen * 10 + (clear(p, gone) ? 8 : 0) - hides * 9 - abs(left - 12) + (new Set(mines.map((j) => cell(j)[1])).size > 1 ? 3 : 0);
      if (!best || score > best.score) best = { score, m, count, gone, p, mines, near };
    }
  }
  const seenMines = [...best.m].filter((j) => clear(j, best.gone) && best.near(j).some((k) => best.gone.has(k)));
  const front = (j) => { const [x, y, z] = cell(j); return abs(x - z) + 2.5 * abs(y - 2.6) - 0.35 * (x + z); };
  const doomed = seenMines.filter((j) => !best.mines.includes(j)).sort((a, b) => front(a) - front(b))[0] ?? best.mines[0];
  return { ...best, start, doomed, marked: seenMines.filter((j) => j !== doomed) };
})();
window.block = block;
const wave = (i) => AT.open * B + block.gone.get(i) * 0.075;
hear(AT.open, 'click');
new Set([...block.gone.values()]).forEach((d) => hear(AT.open + (d * 0.075) / B, 'pop', d));
block.mines.sort((a, b) => cell(a)[0] - cell(a)[2] - cell(b)[0] + cell(b)[2]).forEach((j, k) => hear(AT.count + k, 'count', k));

const SHAPES = [['sphere', 'radar'], ['hourglass', 'hazard'], ['ring', 'felt'], ['pyramid', 'desert']];
const forms = SHAPES.map(([s]) => {
  const d = s === 'ring' ? [9, 3, 9] : [7, 7, 7], t = topology(s, d), step = [1, d[0], d[0] * d[1]], inside = (i) => { const c = coords(i, d); return step.every((f, k) => c[k] > 0 && c[k] < d[k] - 1 && t.present[i - f] && t.present[i + f]); };
  let list = [...t.cells]; if (list.length > 216) list = list.filter((i) => !inside(i));
  return list.map((i) => { const c = coords(i, d); return V(c[0] - (d[0] - 1) / 2, c[1] - (d[1] - 1) / 2, c[2] - (d[2] - 1) / 2); }).sort((a, b) => a.y - b.y || Math.atan2(a.z, a.x) - Math.atan2(b.z, b.x)).slice(0, 216);
});
window.forms = forms.map((f) => f.length);
SHAPES.forEach((_, k) => hear(AT.shapes + k, 'shape', k));
/** Where cube i of 216 stands in shape k; the ones a shape has no place for wait in its middle. */
const stand = (k, i, o) => { const f = forms[k], j = floor((i * f.length) / 216), first = i === 0 || floor(((i - 1) * f.length) / 216) !== j; o.copy(f[j]); return first ? 1 : 0; };

const DAYS = 31, SKIP = 2, dayAt = (d, o) => o.set(((d + SKIP) % 7) - 3, 2 - floor((d + SKIP) / 7), 0).multiplyScalar(1.13), TODAY = 17;
const dayFlip = (d) => (AT.daily + 0.1 + (d / TODAY) * 0.85) * B;
for (let d = 0; d < TODAY; d += 2) hear(dayFlip(d) / B, 'tick', d); hear(AT.daily + 1, 'flag', 1);

const racers = [0, 1].map((k) => { const left = [...Array(64).keys()].sort((a, b) => h(a, 40 + k) + coords(b, [4, 4, 4])[1] * 0.35 - h(b, 40 + k) - coords(a, [4, 4, 4])[1] * 0.35); return left.map((c, i) => ({ c, mine: h(c, 60 + k) < 0.13, t: (AT.race + 0.12 + (i / 64) * (k ? 2.3 : 1.35)) * B })); });
racers[0].forEach((c, i) => { if (i % 5 === 0) hear(c.t / B, 'pop', floor(i / 6), -0.6); }); racers[1].forEach((c, i) => { if (i % 6 === 0 && c.t < AT.hush * B) hear(c.t / B, 'pop', floor(i / 8), 0.6); });
hear(AT.race + 1.45, 'win'); hear(AT.hush + 1.9, 'press'); hear(AT.boom, 'boom'); hear(AT.logo, 'logo'); hear(AT.logo + 1, 'flag', 2); hear(AT.logo + 1.5, 'thud', 1);

// -------------------------------------------------------------------- camera
/** Passes through every key without stopping. Each shot has its own list, so a new list is a cut. */
const run = (keys, t) => {
  const b = t / B; let i = 0; while (i < keys.length - 2 && b > keys[i + 1][0]) i++;
  const [k0, k1, k2, k3] = [keys[max(0, i - 1)], keys[i], keys[i + 1], keys[min(keys.length - 1, i + 2)]], d = k2[0] - k1[0], u = clamp((b - k1[0]) / d, 0, 1.0001);
  return k1.slice(1).map((v, j) => {
    const m1 = k0 === k1 ? 0 : ((k2[j + 1] - k0[j + 1]) / (k2[0] - k0[0])) * d, m2 = k3 === k2 ? 0 : ((k3[j + 1] - k1[j + 1]) / (k3[0] - k1[0])) * d;
    // Never past a key that both neighbours lie on one side of.
    const s1 = (v - k0[j + 1]) * (k2[j + 1] - v) <= 0 ? 0 : m1, s2 = (k2[j + 1] - v) * (k3[j + 1] - k2[j + 1]) <= 0 ? 0 : m2, u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * v + (u3 - 2 * u2 + u) * s1 + (-2 * u3 + 3 * u2) * k2[j + 1] + (u3 - u2) * s2;
  });
};
const far = tall ? 1.52 : 1, P = place(block.p), low = tall ? 0.16 : 0;
// beat, yaw, pitch, distance, look at x y z, lens opening, reach of the lamps, picture shifted down
const SHOTS = [
  [0, [[0, 0, 1.5706, tall ? 37.5 : 21.4, 0, FLOOR + 0.5, 0, 0.05, 13, 0], [3.4, 0, 1.5706, tall ? 36 : 20.3, 0, FLOOR + 0.5, 0, 0.05, 13, 0], [5.6, 0.34, 0.82, 27 * far, 0, -1, 0, 0.12, 13, low * 0.7], [7.3, 0.72, 0.5, 23.5 * far, 0, 0, 0, 0.14, 11, low],
    [9.6, 0.86, 0.48, 23 * far, 0.1, 0, 0.1, 0.14, 9, low], [11.9, 0.72, 0.42, 11.8 * far, P.x, P.y, P.z, 0.12, 8, low], [14, 0.86, 0.4, 11.1 * far, P.x, P.y, P.z, 0.12, 8, low], [16, 1.0, 0.44, 10.6 * far, P.x, P.y, P.z, 0.12, 8, low]]],
  [AT.shapes, [[16, 0.3, 0.36, 24.5 * far, 0, 0, 0, 0.16, 9, low], [20, 1.0, 0.4, 23 * far, 0, 0, 0, 0.16, 9, low]]],
  [AT.daily, [[20, -0.42, 0.16, 23.5 * far, 0, 0, 0, 0.16, 9, low], [22, -0.2, 0.1, 21.5 * far, 0, 0, 0, 0.16, 9, low]]],
  [AT.race, [[22, 0.0, 0.42, tall ? 42 : 25, 0, 0, 0, 0.14, 12, 0], [24, 0.0, 0.34, tall ? 39.5 : 23.4, 0, 0, 0, 0.14, 12, 0]]],
  [AT.hush, [[24, 0.98, 0.46, 25 * far, 0, 0, 0, 0.14, 9, low], [26, 0.86, 0.42, 22.6 * far, 0, 0, 0, 0.14, 9, low], [27.4, 0.82, 0.4, 24 * far, 0, 0, 0, 0.3, 14, low * 0.4], [32, 0.74, 0.36, 25 * far, 0, 0, 0, 0.42, 14, 0]]],
];
/** The middle of the exposure. Cuts go by this, so that no picture holds two shots. */
let still = 0;
const camera = (t) => { const shot = SHOTS.findLast(([b]) => still >= b * B - 1e-6) ?? SHOTS[0]; return run(shot[1], t); };

// Colours: the game's own themes.
const look = (id, ink = '#ffffff') => ({ a: lin(THEMES[id].room[0]), b: lin(THEMES[id].room[2]), cube: lin(THEMES[id].cube), ink: lin(ink), dark: lin(THEMES[id].room[2]).multiplyScalar(0.12), id });
const teal = { ...look('classic'), a: lin('#0f9693'), b: lin('#046062'), cube: lin('#c6cacd') }, sheet = look('paper', '#101214');
sheet.cube = lin('#e4e8eb'); sheet.a = lin('#ffffff'); sheet.b = lin('#dbe2e7');
const LOOKS = [[-9, teal], ...SHAPES.map(([, id], k) => [AT.shapes + k, look(id, id === 'hazard' ? '#101214' : '#ffffff')]), [AT.daily, sheet], [AT.race, look('night')], [AT.hush, teal]];
LOOKS.find(([, l]) => l.id === 'felt')[1].cube = lin('#f1ecdf'); LOOKS.find(([, l]) => l.id === 'radar')[1].cube = lin('#2f9a5a');
const lookNow = () => LOOKS.findLast(([b]) => still >= b * B - 1e-6)[1];

// -------------------------------------------------------------------- the action
const p1 = V(), p2 = V(), q1 = new Quaternion(), s1 = V(), tint = new Color(), PLATE = lin('#8b9297');
const shade = (c, i, k = 1) => tint.copy(c).multiplyScalar(k * (0.965 + 0.07 * h(i, 9)));
let knock = 0;

function flatBoard(t, c) {
  let press = 0; for (let s = 0; s < 6; s++) press += ring(t - landing(s), 30, 11) * 0.05;
  for (const o of tiles) {
    const start = landing(o.s) - 0.5 + 0.007 * (o.x + o.z), k = 1 - cos((part(t, start, landing(o.s) + 0.004 * (o.x + o.z)) * PI) / 2), grow = part(t, start - 0.3, start - 0.08);
    const opened = t > (flat.open[o.i] ?? 99) ? quick(part(t, flat.open[o.i], flat.open[o.i] + 0.26)) * (1 - soft(grow)) : 0, thin = mix(1, 0.14, opened);
    const local = p1.set(o.x - 2.5, 0, o.z - 2.5), turn = k * PI * o.way * (o.alongX ? 1 : -1);
    q1.setFromAxisAngle(o.alongX ? Z : X, turn); local.applyQuaternion(q1);
    const rest = FLOOR + 0.5, y = mix(rest, o.s - HALF, k) + sin(k * PI) * (2.4 + o.s * 0.55) * (1 - 0.25 * k);
    p2.set(mix(o.c.x, 0, k) + local.x, y + local.y - (1 - thin) * 0.48, mix(o.c.z, 0, k) + local.z);
    if (k >= 1) p2.y = FLOOR + (p2.y - FLOOR) * (1 - press);
    const f = flat.flag[o.i], flagged = t > (f ?? 99) && t < start - 0.12;
    const hit = f > 0 ? ring(t - f, 24, 9) * 0.22 : 0, wide = flagged ? 1 + hit : 1;
    s1.set(wide, thin * wide, wide);
    if (flagged) flags.add(p2, q1, s1, WHITE); else cubes.add(p2, q1, s1, opened > 0 ? shade(c, o.i).lerp(PLATE, opened * 0.75) : shade(c, o.i));
    const n = flat.count[o.i];
    if (n && opened > 0) { p2.y = rest - 0.28; digit(n, p2, 0.98 * pop(part(t, flat.open[o.i] + 0.03, flat.open[o.i] + 0.24)) * (1 - soft(part(t, start - 0.32, start - 0.16)))); }
  }
}

function playedBlock(t, c) {
  const gather = AT.dive * B, near = new Set(block.near(block.p));
  for (let i = 0; i < 216; i++) {
    place(i, p2); const far = p2.distanceTo(P), leave = near.has(i) || i === block.p ? 0 : soft(part(t, gather + (6 - min(6, far)) * 0.055, gather + (6 - min(6, far)) * 0.055 + 0.34)), gone = block.gone.has(i) ? t - wave(i) : -1;
    p2.lerp(P, -0.22 * leave);
    if (gone >= 0) {
      burst(p2, shade(c, i), gone * 1.35, i, 0.9, 0.4);
      const n = block.count[i];
      if (i !== block.p) { if (n) digit(n, p2, 0.98 * pop(part(gone, 0.05, 0.32)) * (1 - soft(part(t, gather - 0.1, gather + 0.3)))); }
      else {
        const b = t / B - AT.count, step = min(3, floor(b) + 1);
        if (b < 0) digit(3, p2, 1.12 * pop(part(gone, 0.05, 0.32)) * (1 - soft(part(t, gather, gather + 0.3)))); else digit(step, p2, 1.75 * (0.6 + 0.4 * pop(clamp((b - step + 1) * 2.4))) * (step === 3 ? 1.12 : 1));
      }
      continue;
    }
    const m = block.mines.indexOf(i), f = (AT.count + m) * B, s = 1 - leave;
    // The first click pushes the cube in before it goes.
    if (i === block.start) p2.addScaledVector(p1.set(-1, -1, -1), 0.05 * part(t, AT.open * B - 0.07, AT.open * B));
    if (m >= 0 && t >= f) { const k = part(t, f, f + 0.3); q1.setFromAxisAngle(Y, (1 - quick(k)) * -PI * 0.5); flags.add(p2, q1, 1 + ring(t - f, 20, 8) * 0.2, WHITE); } else cubes.add(p2, I, s, shade(c, i));
  }
}

/** Each shape sets off a moment early, so that it stands when the beat falls. */
const EARLY = 0.13, TILT = [0, 0.08, 0.5, 0.06], SIZE = (tall ? [0.98, 0.84, 0.84, 0.84] : [1, 0.9, 0.88, 0.9]);
function shapes(t, c) {
  const b = (t + EARLY) / B - AT.shapes, k = clamp(floor(b), 0, 3), u = k || b >= 0 ? (b - k) * B : 0, turn = quick(part(u, 0, 0.5));
  const spin = q1.setFromAxisAngle(Y, k * 0.7 + (t / B - AT.shapes) * 0.3 - (1 - turn) * 1.3).premultiply(new Quaternion().setFromAxisAngle(X, mix(TILT[max(0, k - 1)], TILT[k], turn))).clone(), away = new Quaternion();
  for (let i = 0; i < 216; i++) {
    const on = stand(k, i, p1), was = k ? stand(k - 1, i, p2) : (p2.copy(p1).multiplyScalar(2.2), 0), wait = 0.045 * h(i, 20), m = pop(part(u, wait, wait + 0.23));
    p2.lerp(p1, m).multiplyScalar(1 + sin(clamp(m) * PI) * 0.12 + ring(u - EARLY, 22, 9) * 0.05).multiplyScalar(SIZE[k]).applyQuaternion(spin);
    away.setFromAxisAngle(a1.set(h(i, 21) - 0.5, h(i, 22) - 0.5, h(i, 23) - 0.5).normalize(), (1 - min(1, m)) * 2.4).premultiply(spin);
    cubes.add(p2, away, mix(was, on, clamp(m)) * SIZE[k], shade(c, i));
  }
}

function calendar(t, c) {
  const u = t - AT.daily * B + 0.12;
  for (let d = 0; d < DAYS; d++) {
    dayAt(d, p2); const inn = pop(part(u, 0.012 * (p2.x + 4), 0.012 * (p2.x + 4) + 0.3)), f = d === TODAY ? (AT.daily + 1) * B : d < TODAY ? dayFlip(d) : 99, k = part(t, f, f + 0.26), today = d === TODAY ? pop(part(t, f - 0.02, f + 0.3)) : 0;
    p2.z += (1 - inn) * -7 + today * 1.5 + sin(k * PI) * 0.55; q1.setFromAxisAngle(d === TODAY ? Y : X, d === TODAY ? (1 - quick(k)) * PI : (1 - soft(k)) * PI);
    const s = clamp(inn) * (1 + today * 0.22);
    if (t >= f && k > 0.42) flags.add(p2, q1, s, WHITE); else cubes.add(p2, k > 0 ? q1 : I, s, shade(c, d));
  }
}

const SIDES = [lin('#ffc400'), lin('#2a78ff')];
function race(t) {
  const u = t - AT.race * B + 0.1;
  racers.forEach((list, k) => {
    const side = k ? 1 : -1, end = list.at(-1).t, inn = pop(part(u, 0.03 * k, 0.3 + 0.03 * k)), spin = new Quaternion().setFromAxisAngle(Y, 0.62 * side + u * 0.75 * side), hop = k ? 0 : abs(sin(part(t, end + 0.03, end + 0.42) * PI)) * 0.8;
    const mid = tall ? V(0, side * -5.7, 0) : V(side * 6.4, 0, 0);
    list.forEach(({ c: id, mine: m, t: when }) => {
      const [x, y, z] = coords(id, [4, 4, 4]); p2.set(x - 1.5, y - 1.5, z - 1.5).multiplyScalar(1.12 * mix(1.8, 1, inn)).applyQuaternion(spin).add(mid); p2.y += hop;
      if (t < when) cubes.add(p2, spin, clamp(inn), shade(SIDES[k], id + k * 64));
      else if (m) flags.add(p2, spin, 1 + ring(t - when, 22, 9) * 0.25, WHITE);
      else { burst(p2, shade(SIDES[k], id + k * 64), (t - when) * 1.7, id + k * 64, 0.7, 0.36); digit(1 + floor(h(id, 70 + k) * 3), p2, 1.05 * pop(part(t - when, 0.03, 0.2)) * (1 - soft(part(t - when, 0.3, 0.55)))); }
    });
  });
}

/** Up to the wrong click, and what comes after: a blast that slows to a drift, with room in the middle for the name. */
const last = SHOTS.at(-1)[1].at(-1), endFacing = new Quaternion().setFromAxisAngle(Y, last[1]).multiply(new Quaternion().setFromAxisAngle(X, -last[2]));
const rests = [...Array(216).keys()].map((i) => {
  const a = i * 2.39996 + h(i, 30) * 0.5, r = sqrt((i % 72) / 72), z = mix(-15, 9.5, h(i, 31)), e = tall ? [5.4 + r * 6, 7 + r * 8] : [9.3 + r * 6.5, 4.9 + r * 4.6], s = (25 * far - z) / (25 * far);
  return V(cos(a) * e[0] * s, sin(a) * e[1] * s, z).applyQuaternion(endFacing);
});
const D0 = place(block.doomed);
const FIRE = ['#ffe9a0', '#ffb30f', '#ff6a08', '#c22c08', '#2b2320', '#17191b'].map((c, k) => lin(c).multiplyScalar([1.7, 1.35, 1.15, 0.95, 1, 1][k]));
function doom(t, c) {
  const u = t - AT.boom * B, go = u > 0 ? 1 - exp(-3.1 * u) : 0, slow = u > 0 ? u : 0;
  for (let i = 0; i < 216; i++) {
    place(i, p2);
    if (block.gone.has(i)) { const n = block.count[i]; if (n) digit(n, p2.lerp(p1.copy(p2).sub(D0).multiplyScalar(3).add(D0), go), 0.98 * (1 - part(u, 0.02, 0.26))); if (u < 0) continue; }
    if (block.gone.has(i) ? i % 3 : 0) continue;
    if (i === block.doomed) { if (u < 0) { const k = part(u, -0.09, 0); p2.addScaledVector(p1.set(-0.5, -0.5, -0.5), 0.1 * k); cubes.add(p2, I, 1, shade(c, i, 1.12)); } continue; }
    const away = p2.distanceTo(D0), g = u > 0 ? 1 - exp(-3.1 * max(0, u - away * 0.012)) : 0, new_ = block.gone.has(i) ? clamp(g * 1.5) : 1;
    p1.copy(rests[i]).multiplyScalar(1 + slow * 0.018); p2.lerp(p1, g);
    q1.setFromAxisAngle(a1.set(h(i, 33) - 0.5, h(i, 34) - 0.5, h(i, 35) - 0.5).normalize(), g * (3 + 5 * h(i, 36)) + slow * 0.16 * (g > 0 ? 1 : 0));
    const mark = block.marked.includes(i) || (u > 0 && h(i, 37) < 0.1 && block.m.has(i)); if (mark) flags.add(p2, q1, new_, WHITE); else cubes.add(p2, q1, new_, shade(c, i));
  }
  if (u > 0) {
    for (let i = 0; i < 170; i++) {
      const life = 0.32 + 0.46 * h(i, 50) ** 1.5, k = u / life; if (k >= 1) continue;
      a1.set(h(i, 51) - 0.5, h(i, 52) - 0.42, h(i, 53) - 0.5).normalize(); p2.copy(D0).addScaledVector(a1, (1 - exp(-6 * u)) * (0.8 + 5.4 * h(i, 54))); p2.y += u * 1.2;
      const heat = k * 4.6 + h(i, 55) * 0.7, j = min(4, floor(heat)); tint.copy(FIRE[j]).lerp(FIRE[j + 1], heat - j);
      balls.add(p2, I, (0.22 + 0.85 * h(i, 56) ** 2) * pop(clamp(k * 6)) * sqrt(max(0, 1 - k)), tint);
    }
    for (let i = 0; i < 24; i++) burst(D0, lin('#e4121c'), u * 0.9, 900 + i, 1.2 + 3 * h(i, 57));
  }
  fire.position.copy(D0).addScaledVector(a1.set(1, 1, 1), 1.2); fire.intensity = u > 0 ? 260 * exp(-6 * u) : 0;
}

// -------------------------------------------------------------------- words
await document.fonts.load('850 100px "Archivo Variable"'); await document.fonts.ready;
const page = new Scene(), pageEye = new OrthographicCamera(0, W, 0, -H, -10, 10);
const FACE = (px, weight = 830) => `${weight} ${px}px "Archivo Variable"`, U = 2;
const texture = (c) => { const t = new CanvasTexture(c); t.minFilter = LinearMipmapLinearFilter; t.anisotropy = 8; t.premultiplyAlpha = true; return t; };
const quad = (map, w, hh, order = 0) => {
  const m = new Mesh(new PlaneGeometry(1, 1).translate(0.5, -0.5, 0), new ShaderMaterial({
    transparent: true, premultipliedAlpha: true, depthTest: false, depthWrite: false, uniforms: { map: { value: map }, box: { value: [0, 0, 1, 1] }, ink: { value: new Color(1, 1, 1) }, cut: { value: [-1e5, 1e5] }, alpha: { value: 1 } },
    vertexShader: 'varying vec2 v; varying float y; uniform vec4 box; void main(){ v = box.xy + uv * box.zw; vec4 p = modelMatrix * vec4(position, 1.); y = -p.y; gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: 'uniform sampler2D map; uniform vec3 ink; uniform vec2 cut; uniform float alpha; varying vec2 v; varying float y; void main(){ if (y < cut.x || y > cut.y) discard; vec4 c = texture2D(map, v); if (c.a > 0.) c.rgb = pow(c.rgb / c.a, vec3(2.2)) * c.a; gl_FragColor = vec4(c.rgb * ink, c.a) * alpha; }',
  }));
  m.scale.set(w, hh, 1); m.renderOrder = order; m.frustumCulled = false; page.add(m); return m;
};
/** A line of type, letter by letter, so that each can move on its own. x is its left, middle or right by `side`. */
class Line {
  constructor(text, px, x, y, from, to, { side = 0.5, gap = -0.045, weight = 830, step = 0.016, ink, tuck = {} } = {}) {
    const c = document.createElement('canvas'), g = c.getContext('2d'), P = px * U; g.font = FACE(P, weight); g.letterSpacing = `${gap * P}px`; g.fontKerning = 'normal';
    const wide = g.measureText(text).width, pad = 0.12 * P; c.width = Math.ceil(wide + 2 * pad); c.height = Math.ceil(P * 1.3);
    g.font = FACE(P, weight); g.letterSpacing = `${gap * P}px`; g.fillStyle = '#fff'; g.textBaseline = 'alphabetic';
    // Each letter alone on its own strip: tight type overlaps, and a cut would take a slice of the neighbour.
    Object.assign(this, { y, px, from: from * B, to: to * B, step, ink }); this.letters = [];
    const left = x - (wide / U) * side;
    [...text].forEach((ch, i) => {
      if (ch === ' ') return;
      const start = g.measureText(text.slice(0, i + 1)).width - g.measureText(ch).width, w = g.measureText(ch).width + 2 * pad, k = document.createElement('canvas'); k.width = Math.ceil(w); k.height = c.height;
      const kg = k.getContext('2d'); kg.font = FACE(P, weight); kg.fillStyle = '#fff'; kg.textBaseline = 'alphabetic'; kg.fillText(ch, pad, P * 0.98);
      const m = quad(texture(k), k.width / U, k.height / U, 1); m.userData = { x: left + (start - pad) / U + (tuck[i] ?? 0) * px, i }; this.letters.push(m);
    });
    this.wide = wide / U; this.left = left;
  }
  draw(t, ink) {
    const top = this.y - this.px * 0.86, end = this.y + this.px * 0.28;
    for (const m of this.letters) {
      const { x, i } = m.userData, k = part(t, this.from + i * this.step, this.from + i * this.step + 0.5), out = part(t, this.to - 0.2 + i * 0.006, this.to + i * 0.006);
      m.visible = k > 0 && t < this.to; if (!m.visible) continue;
      m.position.set(x, -(this.y - this.px * 0.98 + (1 - quick(k)) * this.px * 1.15 - out ** 3 * this.px * 1.2), 0);
      const u = m.material.uniforms; u.cut.value = [top, end]; u.ink.value.copy(this.ink ?? ink); u.alpha.value = 1;
    }
  }
}
const lines = [];
/** Two halves of a sentence: either side of the subject when the picture is wide, above it when it is tall. */
const gauge = document.createElement('canvas').getContext('2d');
const fit = (rows, room, most) => { gauge.font = FACE(100); gauge.letterSpacing = '-4.5px'; return min(most, (100 * room) / max(...rows.map((r) => gauge.measureText(r).width))); };
const say = (a, b, from, to, second = 0.5, ink) => {
  if (tall) { const rows = [a, b].map((x) => x.replace('\n', ' ')), px = fit(rows, W * 0.84, 168); rows.forEach((x, k) => lines.push(new Line(x, px, W / 2, 330 + k * px, from + k * second, to, { ink }))); return; }
  const [l, r] = [a.split('\n'), b.split('\n')], px = fit([...l, ...r], W * 0.235, 148);
  [l, r].forEach((rows, k) => rows.forEach((x, j) => lines.push(new Line(x, px, W * (k ? 0.862 : 0.138), H / 2 + px * (0.34 + (j - (rows.length - 1) / 2) * 0.96), from + k * second + j * 0.15, to, { ink }))));
};
say('Now in', '3D.', AT.name3d, 10.1);
say('Numbers', 'count\nmines.', AT.count - 0.7, 15.95, 1);
say('Twelve', 'shapes.', AT.shapes, 19.98, 0.25);
say('A new\nblock', 'every\nday.', AT.daily, 21.98, 0.4);
{ const px = tall ? 176 : 158; ['Race', 'friends.'].forEach((x, k) => lines.push(new Line(x, px, W / 2, H / 2 + px * (0.34 + (k - 0.5) * 0.96), AT.race + k * 0.25, 23.98))); }
say('One\nwrong', 'click.', AT.hush + 0.1, AT.boom, 0.7);

const mark = (() => {
  const px = tall ? 172 : 248, gap = -0.055, y = tall ? H * 0.47 : H * 0.49, c = document.createElement('canvas').getContext('2d'); c.font = FACE(px, 850); c.letterSpacing = `${gap * px}px`;
  const a = c.measureText('masterm').width, b = c.measureText('ne').width, stem = 0.26 * px, wide = a + stem + b, x = W / 2 - wide / 2 + 0.02 * px, o = { side: 0, gap, weight: 850, step: 0.022 };
  const one = new Line('masterm', px, x, y, AT.logo - 0.45, 99, { ...o, tuck: { 6: -0.008 } }), two = new Line('ne', px, x + a + stem, y, AT.logo - 0.05, 99, o); lines.push(one, two);
  const svg = (draw, w, hh) => { const k = document.createElement('canvas'); k.width = Math.ceil(w * U); k.height = Math.ceil(hh * U); const g = k.getContext('2d'); g.scale(U, U); draw(g); return quad(texture(k), k.width / U, k.height / U, 1); };
  const e = 0.0088 * px, stemQ = svg((g) => { g.fillStyle = '#fff'; g.fillRect(0, 0, 19 * e, 59 * e); }, 19 * e + 1, 59 * e + 1), flagQ = svg((g) => { g.fillStyle = '#ff2f28'; g.beginPath(); g.moveTo(0, 0); g.lineTo(50 * e, 17 * e); g.lineTo(0, 34 * e); g.fill(); }, 50 * e + 1, 34 * e + 1);
  const ix = x + a + 0.045 * px;
  const under = new Line('3D Minesweeper, free in your browser', tall ? 50 : 60, W / 2, y + px * (tall ? 0.52 : 0.48), AT.logo + 0.7, 99, { gap: -0.02, weight: 640, step: 0.006 }); lines.push(under);
  // The key: a raised square of the original, with the address on it.
  const ks = tall ? 66 : 62, kw = c.font = FACE(ks, 780), label = (c.letterSpacing = `${-0.02 * ks}px`, c.measureText('mastermine.fun').width), bw = label + ks * 1.5, bh = ks * 1.78, e2 = 6;
  const button = svg((g) => { g.fillStyle = '#8d0a10'; g.fillRect(0, 0, bw, bh); g.fillStyle = '#ff6a66'; g.beginPath(); g.moveTo(0, 0); g.lineTo(bw, 0); g.lineTo(bw - e2, e2); g.lineTo(e2, bh - e2); g.lineTo(0, bh); g.fill(); g.fillStyle = '#e4121c'; g.fillRect(e2, e2, bw - 2 * e2, bh - 2 * e2); g.fillStyle = '#fff'; g.font = kw; g.letterSpacing = `${-0.02 * ks}px`; g.textBaseline = 'alphabetic'; g.fillText('mastermine.fun', ks * 0.76, bh / 2 + ks * 0.33); }, bw, bh);
  const by = y + px * (tall ? 0.84 : 0.72);
  return (t) => {
    const on = t > (AT.logo - 0.45) * B; stemQ.visible = flagQ.visible = button.visible = on; if (!on) return;
    const k = quick(part(t, (AT.logo - 0.09) * B, (AT.logo - 0.09) * B + 0.5)), base = y - 59 * e; stemQ.position.set(ix, -(base + (1 - k) * px * 1.15), 0); stemQ.material.uniforms.cut.value = [y - px * 0.86, y + 0.5];
    const f = (AT.logo + 1) * B, fall = part(t, f - 0.26, f); flagQ.visible = fall > 0; flagQ.position.set(ix, -(y - 100 * e - (1 - fall * fall) * H * 0.62 - max(0, ring(t - f, 24, 10)) * px * 0.1), 0);
    const p = part(t, (AT.logo + 1.3) * B, (AT.logo + 1.3) * B + 0.34), s = pop(p); button.visible = p > 0; button.scale.set(bw * s, bh * s, 1); button.position.set(W / 2 - (bw * s) / 2, -(by + (bh * (1 - s)) / 2), 0);
  };
})();

const HAND = 62 * (tall ? 1.15 : 1);
const hand = (() => { const c = document.createElement('canvas'); c.width = 288; c.height = 408; const g = c.getContext('2d'); g.scale(12, 12); g.lineJoin = 'round'; const p = new Path2D('M2 2v25.5l6.2-5.6 4 9.6 4.7-2-4-9.3H21z'); g.shadowColor = '#0008'; g.shadowBlur = 16; g.shadowOffsetY = 8; g.lineWidth = 2.4; g.strokeStyle = '#fff'; g.stroke(p); g.shadowColor = 'transparent'; g.fillStyle = '#0c0d0e'; g.fill(p); return quad(texture(c), HAND, HAND * 34 / 24, 5); })();
/** Where the pointer is headed: [beat it arrives, place in the world, does it press]. */
const flatAt = (i) => V((i % FW) - FW / 2 + 0.5, FLOOR + 0.95, floor(i / FW) - FD / 2 + 0.5), up = (i, k = 0.5) => place(i).add(V(k, k, k));
const TRIPS = [
  { from: -1, to: 4.2, stops: [[-1, V(tall ? 3 : 6, FLOOR, tall ? 7 : 4)], ...flat.hits.map(([i, b]) => [b, flatAt(i), true])], off: V(tall ? 8 : 12, FLOOR, 9) },
  { from: 6.6, to: 9.6, stops: [[6.4, V(6, -4, 6)], [AT.open, up(block.start), true]], off: V(7, -3, 8) },
  { from: 24.1, to: 26.05, stops: [[23.7, V(7, -4, 6)], [25.1, up(block.doomed, 0.4).add(V(0.7, 0.5, -0.4))], [25.9, up(block.doomed, 0.42), true], [26.1, up(block.doomed, 0.42)]] },
];
const v1 = V();
const point = (w) => { v1.copy(w).project(eye); return [((v1.x + 1) / 2) * W, ((1 - v1.y) / 2) * H]; };
function pointer(t) {
  const b = t / B, trip = TRIPS.find((s) => b >= s.from && b < s.to); hand.visible = !!trip; if (!trip) return;
  const s = trip.stops; let i = 0; while (i < s.length - 1 && b >= s[i + 1][0]) i++;
  let [x, y] = point(s[i][1]), press = 0; const next = s[i + 1] ?? (trip.off && [trip.to, trip.off]);
  if (next) { const lead = max(s[i][0] + 0.12, next[0] - 0.95), k = soft(part(b, lead, next[0] - (s[i + 1] ? 0.1 : 0))), [nx, ny] = point(next[1]); y = mix(y, ny, k) - sin(k * PI) * 26; x = mix(x, nx, k); }
  for (const [when, , down] of s) if (down) press = max(press, part(b, when - 0.16, when - 0.02) * (1 - part(b, when + 0.02, when + 0.3)));
  const z = 1 - 0.16 * press; hand.scale.set(HAND * z, HAND * (34 / 24) * z, 1); hand.position.set(x - HAND * 0.085 * z, -(y - HAND * 0.085 * z), 2);
}

// -------------------------------------------------------------------- one moment, then many
const right = V(), upv = V(), fwd = V(), spot = V(), all = [cubes, flags, shards, mine, balls, ...digits.filter(Boolean), ...halos.filter(Boolean)];
function moment(t, s) {
  const [yaw, pitch, dist, x, y, z, open, reach, shift] = camera(t), l = lookNow(), u = t - AT.boom * B;
  knock = u > 0 ? exp(-5 * u) * 0.55 : 0; for (let k = 0; k < 6; k++) knock += exp(-16 * abs(t - landing(k))) * (t > landing(k) ? 0.035 : 0);
  const jx = sin(t * 71) * knock, jy = cos(t * 83) * knock;
  spot.set(x, y, z); eye.position.set(sin(yaw) * cos(pitch), sin(pitch), cos(yaw) * cos(pitch)).multiplyScalar(dist).add(spot); eye.up.set(0, pitch > 1.5 ? 0 : 1, pitch > 1.5 ? -1 : 0); eye.lookAt(spot);
  eye.updateMatrixWorld(); eye.matrixWorld.extractBasis(right, upv, fwd); facing.copy(eye.quaternion);
  eye.updateProjectionMatrix(); const m = eye.projectionMatrix.elements; m[9] += shift; m[8] += jx * 0.06; m[9] += jy * 0.06;
  eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();
  pointer(t); // with the still camera: the pointer does not swim with the lens
  const [lx, ly] = [s.lens[0] * open, s.lens[1] * open]; eye.position.addScaledVector(right, lx).addScaledVector(upv, ly);
  m[8] -= (m[0] * lx) / dist + (s.pixel[0] * 2) / W; m[9] -= (m[5] * ly) / dist + (s.pixel[1] * 2) / H; eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert(); eye.updateMatrixWorld();

  // The lamps turn with the camera, as if the block stood on a turntable.
  const aim = (lampp, a, e, r = 40) => { lampp.position.set(sin(a) * cos(e), sin(e), cos(a) * cos(e)).multiplyScalar(r).add(spot); lampp.target.position.copy(spot); lampp.target.updateMatrixWorld(); };
  aim(key, yaw - 0.85 + s.sun[0] * 0.1, 0.95 + s.sun[1] * 0.1); aim(dome, s.sky[0], s.sky[1]); aim(rim, yaw + 2.5, 0.35);
  for (const d of [key, dome]) { const c = d.shadow.camera; if (c.right !== reach) { c.left = c.bottom = -reach; c.right = c.top = reach; c.updateProjectionMatrix(); } }
  back.material.uniforms.a.value.copy(l.a); back.material.uniforms.b.value.copy(l.b); back.material.uniforms.at.value.set(0, -shift);
  floorMat.color.copy(l.dark); ground.position.y = still < AT.shapes * B ? FLOOR - 0.01 : still < AT.hush * B ? -4.9 : FLOOR - 0.01; ground.visible = u < 0.0; floorMat.opacity = l.id === 'paper' ? 0.2 : 0.42;
  if (t > AT.dive * B && t < AT.shapes * B) floorMat.opacity *= 1 - part(t, AT.dive * B, AT.dive * B + 0.4);
  fire.intensity = 0;

  const b = still / B + 1e-6;
  if (b < 7.6) flatBoard(t, l.cube); else if (b < AT.shapes) playedBlock(t, l.cube); else if (b < AT.daily) shapes(t, l.cube); else if (b < AT.race) calendar(t, l.cube); else if (b < AT.hush) race(t, l.cube); else doom(t, l.cube);
  for (const m of all) m.done();
  for (const line of lines) line.draw(t, l.ink);
  mark(t);
}

const full = new OrthographicCamera(-1, 1, 1, -1, 0, 1), sheetScene = new Scene(), pane = new Mesh(new PlaneGeometry(2, 2)); pane.frustumCulled = false; sheetScene.add(pane);
const PASS = 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const add = new ShaderMaterial({ uniforms: { map: { value: null }, k: { value: 1 } }, vertexShader: PASS, fragmentShader: 'uniform sampler2D map; uniform float k; varying vec2 v; void main(){ gl_FragColor = min(texture2D(map, v), vec4(40.)) * k; }', blending: AdditiveBlending, premultipliedAlpha: true, transparent: true, depthTest: false, depthWrite: false });
add.blending = 5; add.blendSrc = add.blendDst = add.blendSrcAlpha = add.blendDstAlpha = 201; // one plus one
const glow = new ShaderMaterial({ uniforms: { map: { value: null }, dir: { value: new Vector2() }, cut: { value: 0 } }, vertexShader: PASS, blending: NoBlending, depthTest: false, depthWrite: false,
  fragmentShader: 'uniform sampler2D map; uniform vec2 dir; uniform float cut; varying vec2 v; void main(){ vec3 c = vec3(0.); float w = 0.; for (float i = -24.; i <= 24.; i++) { float g = exp(-i * i / 200.); vec3 s = texture2D(map, v + dir * i).rgb; c += max(s - cut, 0.) * g; w += g; } gl_FragColor = vec4(c / w, 1.); }' });
const finish = new ShaderMaterial({ uniforms: { map: { value: sum.texture }, bloom: { value: half[1].texture }, type: { value: wordSum.texture }, flash: { value: 0 }, seed: { value: 0 } }, vertexShader: PASS, blending: NoBlending, depthTest: false, depthWrite: false,
  fragmentShader: `uniform sampler2D map, bloom, type; uniform float flash, seed; varying vec2 v;
  float n(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + seed) * 43758.5453); }
  void main(){
    vec3 c = texture2D(map, v).rgb + texture2D(bloom, v).rgb * 0.55;
    vec2 p = v - .5; c *= 1. - dot(p, p) * 0.34;
    float top = max(c.r, max(c.g, c.b)), s = 0.72; if (top > s) { float d = 1. - s, t2 = 1. - d * d / (top + d - s); c *= t2 / top; c = mix(vec3(t2), c, 1. / (0.12 * (top - t2) + 1.)); }
    c = mix(c, vec3(1.), flash);
    vec4 w = texture2D(type, v); c = c * (1. - w.a) + w.rgb;
    c = mix(c * 12.92, 1.055 * pow(max(c, 0.), vec3(1. / 2.4)) - .055, step(.0031308, c));
    c += (n(gl_FragCoord.xy) + n(gl_FragCoord.xy + 7.) - 1.) * (1.6 / 255.);
    gl_FragColor = vec4(c, 1.); }` });
const paint = (material, into) => { pane.material = material; gl.setRenderTarget(into); gl.render(sheetScene, full); };

const halton = (i, b) => { let f = 1, r = 0; for (i++; i; i = floor(i / b)) { f /= b; r += f * (i % b); } return r; };
const samples = (n) => [...Array(n).keys()].map((i) => {
  const a = 2 * PI * halton(i, 2), r = sqrt(halton(i, 3)), a2 = 2 * PI * halton(i, 7), r2 = sqrt(halton(i, 11));
  return { t: (i + 0.5) / n, lens: [cos(a) * r, sin(a) * r], pixel: [halton(i, 5) - 0.5, halton(i, 13) - 0.5], sun: [cos(a2) * r2, sin(a2) * r2], sky: [2 * PI * halton(i, 17 % 5 + 3), Math.asin(sqrt(0.06 + 0.94 * halton(i, 2)))] };
});
const sets = {};
/** Draw the picture at frame n: many moments of a half-open shutter, averaged. */
window.shoot = (n, count = 40, fps = 60) => {
  const set = (sets[count] ??= (() => { const s = samples(count), r = random(5), order = s.map((_, i) => i); for (let i = count - 1; i > 0; i--) { const j = floor(r() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; } return s.map((x, i) => ({ ...x, t: (order[i] + 0.5) / count })); })());
  gl.setClearColor(0, 0); for (const r of [sum, wordSum]) { gl.setRenderTarget(r); gl.clear(); }
  still = (n + 0.275) / fps;
  for (const s of set) {
    moment((n + s.t * 0.55) / fps, s);
    gl.setRenderTarget(one); gl.clear(); gl.render(world, eye); gl.setRenderTarget(words); gl.clear(); gl.render(page, pageEye);
    add.uniforms.k.value = 1 / count; add.uniforms.map.value = one.texture; paint(add, sum); add.uniforms.map.value = words.texture; paint(add, wordSum);
  }
  glow.uniforms.cut.value = 1.05; glow.uniforms.map.value = sum.texture; glow.uniforms.dir.value.set(2.2 / W, 0); paint(glow, half[0]);
  glow.uniforms.cut.value = 0; glow.uniforms.map.value = half[0].texture; glow.uniforms.dir.value.set(0, 2.2 / H); paint(glow, half[1]);
  const u = n / fps - AT.boom * B; finish.uniforms.flash.value = u >= -0.001 ? 0.7 * exp(-u * 36) : 0; finish.uniforms.seed.value = (n % 60) * 0.37;
  paint(finish, null);
};
window.picture = async (n, count, quality = 0.97) => {
  window.shoot(n, count); const b = await new Promise((r) => gl.domElement.toBlob(r, 'image/jpeg', quality)), a = new Uint8Array(await b.arrayBuffer()); let s = '';
  for (let i = 0; i < a.length; i += 32768) s += String.fromCharCode(...a.subarray(i, i + 32768)); return btoa(s);
};
events.sort((a, b) => a.t - b.t);
window.ready = { frames: Math.round(LONG * 60) };
