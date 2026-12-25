import type { Stage } from '../render/stage';
import { panel, peel, pointer, result, screen, session, settings, spread, tense, tool } from './session';
import { sound } from '../audio/sound';

const HOLD_MS = 340;
const ARROWS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };

interface Finger { x: number; y: number; x0: number; y0: number; button: number; kind: string }

/** Tell a trackpad from a wheel by how it scrolls. Exported for tests. */
export function looksLikeTrackpad(e: { deltaMode: number; deltaX: number; deltaY: number; wheelDeltaY?: number }): boolean | null {
  if (e.deltaMode !== 0) return false;
  if (e.deltaX !== 0 && e.deltaY !== 0) return true;
  const w = e.wheelDeltaY;
  // Trackpads report exactly -3 per pixel; wheels report steps of 120 whatever the pixel distance.
  if (w && w !== -3 * e.deltaY && Math.abs(w) % 120 === 0) return false;
  if (w && w === -3 * e.deltaY && Math.abs(e.deltaY) < 40) return true;
  if (!Number.isInteger(e.deltaY)) return false;
  return null;
}

/**
 * Turns pointer, wheel, gesture and key events into orbit, zoom and moves.
 * Whether something was a click is decided only by how far it travelled.
 */
export function bindInput(canvas: HTMLCanvasElement, stage: Stage, ring: HTMLElement): { frame: (dt: number) => void } {
  const rig = stage.rig;
  const fingers = new Map<number, Finger>();
  let mode: 'idle' | 'maybe' | 'orbit' | 'pan' | 'pinch' | 'spent' = 'idle';
  let trail: { t: number; x: number; y: number }[] = [];
  let hold = 0;
  let gap = 0, mid = { x: 0, y: 0 };
  let mouse: { x: number; y: number } | null = null;
  let hovering = false;
  let cursor = -1;
  let wheelKind: 'orbit' | 'zoom' = 'orbit', wheelAt = 0;
  let turned = 0;
  let downOn = -1;

  const ndc = (x: number, y: number): [number, number] => {
    const r = canvas.getBoundingClientRect();
    return [((x - r.left) / r.width) * 2 - 1, 1 - ((y - r.top) / r.height) * 2];
  };
  const pick = (x: number, y: number) => stage.pick(...ndc(x, y));
  const playing = () => screen.value === 'play' && !panel.value;
  const speed = () => (4.6 / Math.min(innerWidth, innerHeight * 1.2)) * settings.value.sensitivity * Math.max(0.4, Math.min(1, 1 / rig.zoomLevel) ** 0.6);

  const spin = (dx: number, dy: number) => {
    rig.orbit(-dx, dy);
    turned += Math.abs(dx) + Math.abs(dy);
    if (turned > 0.9) { turned = 0; session.teach(true); }
  };
  const cancelHold = () => { clearTimeout(hold); hold = 0; ring.classList.remove('on'); stage.press(-1); tense.value = false; };
  /** Measure a pinch afresh from the two fingers that lead it. */
  const spanFingers = () => {
    const [a, b] = [...fingers.values()] as [Finger, Finger];
    gap = Math.hypot(a.x - b.x, a.y - b.y);
    mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  };
  const setCursor = (i: number) => { cursor = i; stage.hover(i); };

  canvas.addEventListener('pointerdown', (e) => {
    sound.unlock();
    if (!playing()) return;
    canvas.setPointerCapture(e.pointerId);
    pointer.value = e.pointerType === 'touch' ? 'touch' : pointer.value === 'touch' ? (/Mac/.test(navigator.userAgent) ? 'trackpad' : 'mouse') : pointer.value;
    const wasSpinning = rig.spinning;
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, button: e.ctrlKey && e.button === 0 ? 2 : e.button, kind: e.pointerType });
    if (fingers.size === 2) {
      cancelHold();
      rig.halt();
      rig.release();
      mode = 'pinch';
      spanFingers();
      return;
    }
    if (fingers.size > 2) return;
    rig.halt();
    trail = [{ t: e.timeStamp, x: e.clientX, y: e.clientY }];
    // Catching a spinning block should not also open whatever was under the finger.
    mode = wasSpinning ? 'spent' : 'maybe';
    if (mode === 'spent') return;
    downOn = pick(e.clientX, e.clientY);
    if (downOn >= 0) { stage.press(downOn); tense.value = true; }
    if (e.pointerType !== 'mouse' && downOn >= 0) {
      ring.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
      ring.classList.add('on');
      hold = window.setTimeout(() => {
        const at = downOn;
        cancelHold();
        mode = 'spent';
        // Holding always does what tapping would not.
        if (tool.value === 'mark' && session.game.state[at] === 0) session.primary(at, false);
        else session.secondary(at);
      }, HOLD_MS);
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'touch') { mouse = { x: e.clientX, y: e.clientY }; hovering = true; }
    const f = fingers.get(e.pointerId);
    if (!f) return;
    const px = f.x, py = f.y;
    f.x = e.clientX; f.y = e.clientY;

    if (mode === 'pinch' && fingers.size >= 2) {
      const [a, b] = [...fingers.values()] as [Finger, Finger];
      const g = Math.hypot(a.x - b.x, a.y - b.y), m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      if (gap > 0 && g > 0) rig.zoomBy(gap / g, ...ndc(m.x, m.y));
      rig.pan((m.x - mid.x) / innerHeight, (m.y - mid.y) / innerHeight);
      gap = g; mid = m;
      return;
    }
    if (mode === 'maybe' || mode === 'spent') {
      const slack = f.kind === 'touch' ? 10 : f.kind === 'pen' ? 8 : 5;
      if (Math.hypot(f.x - f.x0, f.y - f.y0) < slack) return;
      cancelHold();
      mode = f.button === 0 && !e.shiftKey ? 'orbit' : 'pan';
      setCursor(-1);
      if (mode === 'orbit') rig.grab();
      canvas.classList.add('grabbing');
    }
    if (mode === 'orbit') {
      spin((f.x - px) * speed(), (f.y - py) * speed());
      trail.push({ t: e.timeStamp, x: f.x, y: f.y });
      while (trail.length > 2 && e.timeStamp - trail[0]!.t > 90) trail.shift();
    } else if (mode === 'pan') rig.pan((f.x - px) / innerHeight, (f.y - py) / innerHeight);
  });

  const up = (e: PointerEvent, cancelled: boolean) => {
    const f = fingers.get(e.pointerId);
    if (!f) return;
    fingers.delete(e.pointerId);
    const was = mode;
    cancelHold();
    canvas.classList.remove('grabbing');
    if (was === 'pinch') {
      // The finger that stays down carries on as an orbit, without a jump.
      if (fingers.size === 1) {
        const rest = [...fingers.values()][0]!;
        rest.x0 = rest.x; rest.y0 = rest.y;
        mode = 'spent';
      } else if (fingers.size > 1) spanFingers();
      else mode = 'idle';
      return;
    }
    if (fingers.size) return;
    mode = 'idle';
    if (was === 'orbit') {
      const a = trail[0]!, b = trail.at(-1)!;
      const dt = (b.t - a.t) / 1000;
      const fresh = !cancelled && e.timeStamp - b.t < 60 && dt > 0.008;
      rig.release(fresh ? (-(b.x - a.x) / dt) * speed() : 0, fresh ? ((b.y - a.y) / dt) * speed() : 0);
      return;
    }
    if (was !== 'maybe' || cancelled) return;
    const i = pick(f.x, f.y);
    // The press and the release must agree, or the click meant something else.
    if (i !== downOn) return;
    if (f.button === 1) rig.resetView();
    else if (f.button === 2) session.secondary(i);
    else session.primary(i);
  };
  canvas.addEventListener('pointerup', (e) => up(e, false));
  canvas.addEventListener('pointercancel', (e) => up(e, true));
  canvas.addEventListener('pointerleave', () => { mouse = null; if (!fingers.size) stage.hover(-1); });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('auxclick', (e) => e.preventDefault());
  // iOS only lets sound start from the end of a touch.
  addEventListener('touchend', () => sound.unlock(), { passive: true });
  addEventListener('keydown', () => sound.unlock(), { capture: true });
  addEventListener('click', () => sound.unlock(), { capture: true });

  addEventListener('wheel', (e) => {
    if (!(e.target instanceof Element) || !e.target.closest('[data-scroll]')) e.preventDefault();
    if (e.target !== canvas || !playing()) return;
    const at = ndc(e.clientX, e.clientY);
    const unit = e.deltaMode === 1 ? 18 : e.deltaMode === 2 ? 400 : 1;
    const dx = e.deltaX * unit, dy = e.deltaY * unit;
    rig.halt();
    if (e.ctrlKey || e.metaKey) return rig.zoomBy(Math.exp(Math.max(-60, Math.min(60, dy)) * 0.0105), ...at);
    if (e.shiftKey) {
      layers += (dy || dx) / 60;
      const whole = Math.trunc(layers);
      if (whole) { layers -= whole; session.setPeel(peel.value + whole); }
      return;
    }
    const want = settings.value.scroll;
    if (want !== 'auto') wheelKind = want;
    else {
      const pad = looksLikeTrackpad(e as unknown as Parameters<typeof looksLikeTrackpad>[0]);
      // Decide once per gesture; a sideways swipe settles it for good.
      if (e.timeStamp - wheelAt > 250) {
        if (pad !== null) wheelKind = pad ? 'orbit' : 'zoom';
      } else if (pad && e.deltaX) wheelKind = 'orbit';
      pointer.value = wheelKind === 'orbit' ? 'trackpad' : 'mouse';
    }
    wheelAt = e.timeStamp;
    if (wheelKind === 'zoom') return rig.zoomBy(Math.exp(Math.max(-90, Math.min(90, dy)) * 0.0024), ...at);
    const s = speed() * 0.72 * (settings.value.invert ? -1 : 1);
    stage.hover(-1);
    spin(-dx * s, -dy * s);
  }, { passive: false });
  let layers = 0;

  // Safari reports trackpad pinches as its own gesture events.
  let pinch = 1;
  const gesture = (e: Event) => {
    e.preventDefault();
    if (e.target !== canvas || !playing() || fingers.size) return;
    const g = e as Event & { scale: number; clientX: number; clientY: number };
    if (e.type === 'gesturechange') rig.zoomBy(pinch / g.scale, ...ndc(g.clientX, g.clientY));
    pinch = e.type === 'gesturechange' ? g.scale : 1;
  };
  for (const n of ['gesturestart', 'gesturechange', 'gestureend']) addEventListener(n, gesture, { passive: false });

  // Show that the board has the keyboard, but only to someone who got here with Tab.
  let tabbed = false;
  addEventListener('keydown', (e) => { tabbed = e.key === 'Tab'; }, { capture: true });
  addEventListener('pointerdown', () => { tabbed = false; canvas.classList.remove('tabbed'); }, { capture: true });
  canvas.addEventListener('focus', () => canvas.classList.toggle('tabbed', tabbed));
  canvas.addEventListener('blur', () => canvas.classList.remove('tabbed'));

  const held = new Set<string>();
  addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    const el = e.target as HTMLElement;
    if (k === 'Escape') {
      e.preventDefault();
      if (panel.value) { panel.value = null; return; }
      if (screen.value !== 'play') return;
      if (session.unfocus()) return;
      if (peel.value) return session.setPeel(0);
      if (session.clearHint()) return;
      panel.value = 'pause';
      return;
    }
    if (k === 'm') return session.mute();
    if (!playing()) return;
    if (k === 'n') return session.again();
    if (result.value) return;
    // Let a focused button or slider keep its own keys.
    const control = el.closest?.('button, input, [role=slider]');
    if (control && (k === ' ' || k === 'Enter' || k.startsWith('Arrow'))) return;
    const target = hovering && mouse && cursor < 0 ? pick(mouse.x, mouse.y) : cursor;
    const arrow = ARROWS[k];
    if (arrow) {
      e.preventDefault();
      hovering = false;
      setCursor(e.shiftKey ? stage.step(cursor, 0, 0, arrow[1]) : stage.step(cursor, arrow[0], arrow[1], 0));
      session.tell(cursor);
      return;
    }
    if ('wasd'.includes(k)) { held.add(k); return; }
    if (e.repeat && k !== '+' && k !== '=' && k !== '-') return;
    switch (k) {
      case ' ': case 'Enter': e.preventDefault(); if (target >= 0) { session.primary(target, false); if (target === cursor) session.tell(cursor); } break;
      case 'f': if (target >= 0) { session.secondary(target); if (target === cursor) session.tell(cursor); } break;
      case 'h': session.askHint(); break;
      case 'e': session.setPeel(peel.value + 1); break;
      case 'q': session.setPeel(peel.value - 1); break;
      case 'x': session.setSpread(spread.value ? 0 : 0.7); break;
      case 'c': rig.resetView(); break;
      case 't': tool.value = tool.value === 'open' ? 'mark' : 'open'; break;
      case '?': panel.value = 'help'; break;
      case '+': case '=': rig.zoomBy(0.86); break;
      case '-': rig.zoomBy(1.16); break;
    }
  });
  addEventListener('keyup', (e) => held.delete(e.key.toLowerCase()));
  addEventListener('blur', () => { held.clear(); fingers.clear(); mode = 'idle'; cancelHold(); rig.release(); });

  return {
    frame(dt) {
      if (held.size && playing()) {
        const s = 2.1 * dt;
        spin(((held.has('a') ? 1 : 0) - (held.has('d') ? 1 : 0)) * s, ((held.has('w') ? 1 : 0) - (held.has('s') ? 1 : 0)) * s);
      }
      if (hovering && mouse && !fingers.size && playing() && performance.now() - wheelAt > 90 && !rig.spinning) {
        const i = pick(mouse.x, mouse.y);
        cursor = -1;
        stage.hover(i);
        canvas.classList.toggle('pointing', i >= 0);
      } else if (!playing()) { cursor = -1; stage.hover(-1); }
    },
  };
}
