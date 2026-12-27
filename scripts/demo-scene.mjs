/* The film itself. Runs inside the page: sets up window.shoot(n), which plays the game up to frame n and draws it. */
export async function film({ tall, fps }) {
  const { stage } = window.mastermine, { rig } = stage;
  const { Game } = await import('/src/core/game.ts'), { generate } = await import('/src/core/generator.ts'), { topology, coords } = await import('/src/core/topology.ts'), { THEMES } = await import('/src/render/themes.ts'), { rng } = await import('/src/core/rng.ts');

  // From here on only the film moves anything.
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = () => 0;
  window.setTimeout = () => 0;
  const play = stage.play.bind(stage), setGame = stage.setGame.bind(stage), resize = stage.resize.bind(stage);
  stage.play = stage.setGame = stage.resize = () => {};
  stage.adapt = () => {};
  rig.home = () => {};
  Math.random = rng(7);

  const W = innerWidth, H = innerHeight;
  const mark = document.querySelector('.title header').cloneNode(true);
  document.getElementById('ui').style.display = 'none';
  document.getElementById('hold').style.display = 'none';
  const layer = document.createElement('div');
  layer.id = 'film';
  layer.innerHTML = `<style>
    #film { position: fixed; inset: 0; color: #fff; pointer-events: none; font-family: var(--sans); }
    #film .film-words { position: absolute; left: ${tall ? 48 : 72}px; ${tall ? 'top: 112px' : 'top: 50%'}; font-size: ${tall ? 74 : 62}px; font-weight: 820; font-stretch: 104%; line-height: 1.02; letter-spacing: -0.035em; white-space: pre; }
    #film .film-words span { display: block; overflow: hidden; padding: 0.04em 0.1em 0.12em 0; margin-bottom: -0.1em; }
    #film .film-words b { display: block; font-weight: inherit; }
    #film header { position: absolute; left: ${tall ? 48 : 72}px; top: ${tall ? 150 : 272}px; color: #fff; }
    #film header .wordmark { font-size: ${tall ? 109 : 84}px; }
    #film header p { font-size: ${tall ? 34 : 26}px; font-weight: 600; margin-top: ${tall ? 32 : 26}px; }
    #film .site { position: absolute; left: ${tall ? 48 : 72}px; top: ${tall ? 360 : 446}px; font-size: ${tall ? 32 : 25}px; font-weight: 700; color: #fff; background: #d0121b; border: 4px solid; border-color: #ff6a66 #8d0a10 #8d0a10 #ff6a66; padding: ${tall ? '14px 24px 15px' : '11px 20px 12px'}; }
    #film .hand { position: absolute; left: 0; top: 0; width: ${tall ? 52 : 38}px; transform-origin: 12% 8%; filter: drop-shadow(0 3px 5px #0007); }
  </style><div class="film-words"></div><div class="site">Play free at mastermine.fun</div>
  <svg class="hand" viewBox="0 0 24 34"><path d="M2 2v25.5l6.2-5.6 4 9.6 4.7-2-4-9.3H21z" fill="#0c0d0e" stroke="#fff" stroke-width="2.2" stroke-linejoin="round"/></svg>`;
  document.body.append(layer);
  layer.append(mark);
  const say = layer.querySelector('.film-words'), site = layer.querySelector('.site'), hand = layer.querySelector('.hand'), pole = mark.querySelector('.red'), tag = mark.querySelector('p');

  // ------------------------------------------------------------------ helpers
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), mix = (a, b, k) => a + (b - a) * k;
  const part = (t, a, b) => clamp((t - a) / (b - a)), soft = (k) => k * k * k * (k * (k * 6 - 15) + 10), out = (k) => 1 - (1 - k) ** 4;
  const cues = (window.cues = []);
  let now = 0;
  const cue = (name, ...a) => cues.push([+now.toFixed(4), name, ...a]);
  let loud = 0;
  stage.onCue = (c) => {
    const pan = 'i' in c ? clamp((stage.project(c.i).x / W) * 2 - 1, -1, 1) : 0;
    if (c.t === 'open') { if (c.wave < 1 || loud++ % 4 === 0) cue('open', c.value, c.wave, pan); }
    else if (c.t === 'flag') cue('flag', c.on, pan);
    else if (c.t === 'boom') cue('boom', pan);
    else if (c.t === 'home') cue('home');
  };
  const board = (shape, dims, mines, seed, start) => {
    const spec = { shape, dims, mines, mode: 'classic', seed, noGuess: true }, g = new Game(spec), l = generate(g.topo, spec, start);
    g.place(l.mines, l.proven);
    return g;
  };
  /** The first seed whose first click opens about this much of the block. */
  const lively = (shape, dims, mines, start, least, most) => {
    for (let seed = 1; seed < 400; seed++) {
      const g = board(shape, dims, mines, seed, start), n = new Game(g.spec);
      n.place([...g.mines.keys()].filter((c) => g.mines[c]), true); n.open(start);
      if (n.progress > least && n.progress < most) return g;
    }
    throw new Error('no such board');
  };
  let game;
  const show = (g, theme, intro = false) => { game = g; stage.setTheme(THEMES[theme]); setGame(g, intro); rig.radius = rig.goalRadius; };
  const move = (c, flag) => { if (!game.state[c]) play(flag ? game.mark(c) : game.open(c), c); };

  const pads = (side) => (tall ? { top: 0.3 * side, bottom: 0.03, left: 0 } : { top: 0.01, bottom: 0.01, left: 0.38 * side });
  const cam = (yaw, pitch, zoom = 1, side = 1, at = [0, 0, 0]) => {
    rig.yaw = rig.goalYaw = yaw; rig.pitch = rig.goalPitch = pitch; rig.vYaw = rig.vPitch = rig.drift = 0;
    rig.zoom = rig.goalZoom = tall ? zoom * 0.94 : zoom; rig.target.set(...at); rig.goalTarget.set(...at);
    rig.goalPad = pads(side); rig.pad = pads(side);
  };
  resize(W, H, { top: 0, bottom: 0, left: 0 });
  // Numbers as large as the game makes them on a phone: many will watch on one.
  if (stage.digits === 1) { stage.digits = 1.32; stage.u.uSize.value *= 1.32; }

  /** Let the board do what it is doing for a while, unseen and unheard. */
  const settle = (seconds) => {
    const full = stage.draw, heard = stage.onCue;
    stage.draw = () => {}; stage.onCue = () => {};
    for (let t = 0; t < seconds; t += 1 / 60) { clock += 1000 / 60; stage.lastNow = stage.lastDraw = clock - 1000 / 60; stage.awake = 1; stage.tick(clock); }
    stage.draw = full; stage.onCue = heard;
  };
  let clock = 1000;

  // ------------------------------------------------------------------ camera and words
  const S = { click: 0.95, solve: 1.95, dive: 5.0, shapes: 6.9, shape: 0.66, doubt: 8.88, boom: 9.85, name: 12.0, end: 14.6 };
  const path = (t) => {
    if (t < S.shapes) {
      const d = soft(part(t, S.dive - 0.15, S.dive + 1.55));
      cam(0.5 + 0.8 * soft(part(t, -1, 5.2)) - (tall ? 1.05 * soft(part(t, 0.8, 5.4)) - 0.35 * soft(part(t, 4.6, 7.8)) : 0.5 * soft(part(t, 4.6, 7.8))), 0.5 + 0.12 * Math.sin(t * 0.9) - 0.12 * d, mix(1.02 + 0.04 * soft(part(t, 1.4, 2.6)), 0.4, d), 1 - 0.55 * d, deep.map((x) => x * d));
    } else if (t < S.doubt) {
      const n = Math.floor((t - S.shapes) / S.shape), u = t - S.shapes - n * S.shape;
      cam([0.5, 2.4, -0.7][n] + u * [0.75, -0.75, 0.75][n], [0.42, 0.3, 0.46][n], 0.98 - u * 0.08);
    } else if (t < S.boom) cam(0.66 + (t - S.doubt) * 0.1, 0.46, mix(0.98, 0.9, soft(part(t, S.doubt, S.boom))));
    else cam(0.757 + soft(part(t, S.boom, S.end)) * 0.62, 0.46, mix(0.9, 1.02, soft(part(t, S.boom + 0.05, S.boom + 2.6))));
  };
  const WORDS = [
    [-1, S.solve + 0.35, ['Minesweeper,', 'in 3D.'], [-1, S.click - 0.02]],
    [S.solve + 0.4, S.dive - 0.35, ['Numbers count', 'the mines', 'around them.']],
    [S.dive - 0.2, S.dive + 0.82, ['Dig in.']],
    [S.shapes, S.doubt, ['Twelve', 'shapes.']],
    [S.doubt + 0.08, S.boom, ['One wrong', 'click.']],
  ];
  /** Where the clock of the game is. After the bang it slows, then runs on. */
  const pace = (t) => { const u = t - S.boom; return u < 0.13 ? 1 : u < 1.7 ? mix(1, 0.4, out(part(u, 0.13, 0.4))) : mix(0.4, 1.12, soft(part(u, 1.7, 2.3))); };

  // ------------------------------------------------------------------ the boards
  let deep = [0, 0, 0];
  const N = 6, first = topology('block', [N, N, N]);
  show(new Game({ shape: 'block', dims: [N, N, N], mines: 24, mode: 'classic', seed: 1, noGuess: true }), 'classic');
  path(S.click); stage.lastNow = 0; stage.tick(16);
  const see = (x, y) => { const [px, py] = [x * 2 - 1, 1 - y * 2]; return stage.pick(px, py, true); };
  const c0 = tall ? see(0.52, 0.56) : see(0.64, 0.46);
  if (c0 < 0) throw new Error('nothing under the first click');
  const opening = lively('block', [N, N, N], 24, c0, 0.3, 0.45);
  const middle = coords(c0, [N, N, N]).map((x) => (x - (N - 1) / 2) * 0.34);
  deep = middle;
  const cuts = [['sphere', [9, 9, 9], 40, 'radar'], ['hourglass', [7, 7, 7], 16, 'desert'], ['stairs', [7, 7, 7], 18, 'night']].map(([s, d, m, theme]) => {
    const cells = topology(s, d).cells;
    return { theme, start: 0, cells, s, d, m };
  });
  let Doom, bad = -1;

  // ------------------------------------------------------------------ the hand
  const pos = { x: W * (tall ? 0.9 : 0.93), y: H * 1.06, fx: 0, fy: 0, t0: 0, t1: 0, cell: -1, on: true, press: 0 };
  const aimAt = (cell, t0, t1) => { pos.fx = pos.x; pos.fy = pos.y; pos.t0 = t0; pos.t1 = t1; pos.cell = cell; };
  const seen = () => {
    const found = new Map();
    for (let i = 4; i < 36; i++) for (let j = 4; j < 36; j++) {
      const x = i / 40, y = j / 40, c = see(x, y);
      if (c >= 0 && game.state[c] === 0 && !found.has(c)) { const p = stage.project(c); if (Math.hypot(p.x - x * W, p.y - y * H) < 46) found.set(c, p); }
    }
    return [...found].map(([c, p]) => ({ c, ...p }));
  };
  let turn = 0;
  const choose = () => {
    const near = seen().filter(({ c }) => game.topo.neighbors[c].some((n) => game.state[n] === 1 && game.values[n]));
    const flags = near.filter(({ c }) => game.mines[c]), safe = near.filter(({ c }) => !game.mines[c]);
    const pool = turn++ % 3 === 0 && flags.length ? flags : safe.length ? safe : flags;
    const cost = (p) => Math.abs(Math.hypot(p.x - pos.x, p.y - pos.y) - 110) + (game.values[p.c] ? 0 : -60);
    return pool.sort((a, b) => cost(a) - cost(b))[0]?.c ?? -1;
  };

  // ------------------------------------------------------------------ the script: [when, what]
  const script = [];
  const at = (t, f) => script.push([t, f]);
  at(0, () => { show(opening, 'classic', true); settle(0.4); });
  at(0.32, () => aimAt(c0, 0.32, 0.84));
  at(S.click - 0.07, () => { stage.press(c0); pos.press = 1; });
  at(S.click, () => { stage.press(-1); pos.press = 0; move(c0, false); });
  for (let t = S.solve + 0.05, gap = 0.3; t < S.shapes - 0.25; t += gap, gap = Math.max(0.2, gap * 0.94)) {
    let c = -1; const g = gap;
    at(t - g * 0.75, () => { c = choose(); if (c >= 0) aimAt(c, t - g * 0.75, t - 0.05); });
    at(t - 0.05, () => { pos.press = 1; });
    at(t, () => { pos.press = 0; if (c >= 0) move(c, !!game.mines[c]); });
  }
  cuts.forEach((k, n) => at(S.shapes + n * S.shape, () => {
    pos.on = false;
    show(new Game({ shape: k.s, dims: k.d, mines: k.m, mode: 'classic', seed: 1, noGuess: true }), k.theme);
    const p = [0.66, 0.6, 0.66][n], start = tall ? see(0.5, 0.6) : see(p, 0.52), from = start >= 0 ? start : k.cells[k.cells.length - 1];
    show(k.board ??= lively(k.s, k.d, k.m, from, 0.25, 0.75), k.theme);
    settle(0.6);
    move(from, false);
    cue('tick');
  }));
  at(S.doubt, () => {
    const D = [6, 6, 6], corner = 5 + 6 * (5 + 6 * 5);
    show(board('block', D, 24, 12, corner), 'classic'); Doom = game;
    const far = (c) => coords(c, D).reduce((n, x) => n + 5 - x, 0);
    const quiet = stage.onCue; stage.onCue = () => {};
    move(corner, false);
    for (const c of [...game.topo.cells].sort((a, b) => far(a) - far(b))) if (!game.over && !game.state[c] && far(c) < 6) game.mines[c] ? game.mark(c) : game.open(c);
    setGame(game, false); settle(0.6); stage.onCue = quiet;
    pos.on = true; pos.x = W * (tall ? 0.8 : 0.9); pos.y = H * 0.93; pos.cell = -1; pos.t1 = 0;
  });
  at(S.doubt + 0.1, () => {
    const mid = tall ? [W * 0.5, H * 0.6] : [W * 0.68, H * 0.46];
    const s = seen().filter(({ c }) => game.mines[c]).sort((a, b) => Math.hypot(a.x - mid[0], a.y - mid[1]) - Math.hypot(b.x - mid[0], b.y - mid[1]));
    bad = s[0].c; aimAt(bad, S.doubt + 0.1, S.boom - 0.3);
  });
  at(S.boom - 0.06, () => { stage.press(bad); pos.press = 1; });
  at(S.boom, () => { stage.press(-1); pos.press = 0; move(bad, false); pos.cell = -1; pos.gone = S.boom; });
  at(S.name + 0.62, () => cue('flag', true, -0.4));
  at(S.name + 0.8, () => cue('win'));
  script.sort((a, b) => a[0] - b[0]);

  // ------------------------------------------------------------------ one frame
  let next = 0, last = -1;
  const words = (t) => {
    const w = WORDS.find(([a, b]) => t >= a && t < b);
    if (!w) { say.innerHTML = ''; return; }
    const [a, b, lines, when = []] = w;
    say.innerHTML = lines.map((l, k) => { const s = when[k] ?? a + k * 0.07, y = (1 - out(part(t, s, s + 0.34))) * 112 - soft(part(t, b - 0.18, b)) * (b === S.boom || b === S.shapes || b === S.doubt ? 0 : 112); return `<span><b style="transform:translateY(${y}%)">${l}</b></span>`; }).join('');
    if (!tall) say.style.transform = 'translateY(-50%)';
  };
  const close = (t) => {
    const u = t - S.name;
    mark.style.visibility = site.style.visibility = u > 0 ? 'visible' : 'hidden';
    if (u <= 0) return;
    const k = out(part(u, 0, 0.5));
    mark.firstElementChild.style.cssText = `clip-path: inset(-60% -10% ${(1 - k) * 110 - 10}% -10%); transform: translateY(${(1 - k) * 60}%)`;
    const f = part(u, 0.42, 0.62);
    pole.style.cssText = `opacity: ${f > 0 ? 1 : 0}; transform: translateY(${-(1 - f * f) * 90}px)`;
    for (const [el, s] of [[tag, 0.72], [site, 0.86]]) { const q = out(part(u, s, s + 0.4)); el.style.opacity = q; el.style.transform = `translateY(${(1 - q) * 14}px)`; }
  };
  window.shoot = async (n, draw) => {
    if (n !== last + 1) throw new Error('frames go in order');
    last = n; now = n / fps;
    // The view moves first, so that what is under the hand is what the picture shows.
    path(now); rig.camera.updateMatrixWorld();
    while (next < script.length && script[next][0] <= now + 1e-6) script[next++][1]();
    path(now);
    const dt = (1000 / fps) * pace(now);
    clock += dt;
    stage.lastNow = clock - dt; stage.lastDraw = clock - dt; stage.awake = 1;
    const full = stage.draw;
    if (!draw) stage.draw = () => {};
    stage.tick(clock);
    stage.draw = full;
    if (pos.cell >= 0) {
      const p = stage.project(pos.cell), k = soft(part(now, pos.t0, pos.t1)), bend = Math.sin(k * Math.PI) * 0.06;
      pos.x = mix(pos.fx, p.x, k) + (p.y - pos.fy) * bend; pos.y = mix(pos.fy, p.y, k) - (p.x - pos.fx) * bend;
      stage.hover(k > 0.8 ? pos.cell : -1);
    }
    pos.squash = mix(pos.squash ?? 0, pos.press, 0.5);
    const gone = pos.gone ? part(now, pos.gone, pos.gone + 0.12) : 0;
    hand.style.opacity = pos.on ? 1 - gone : 0;
    hand.style.transform = `translate(${pos.x}px, ${pos.y}px) scale(${1 - pos.squash * 0.16})`;
    words(now); close(now);
    if (draw) await new Promise((r) => raf(() => raf(r)));
  };
}
