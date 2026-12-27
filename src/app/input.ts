import { effect } from '@preact/signals';
import type { Stage } from '../render/stage';
import { blind, board, panel, pointer, result, screen, session, settings, spread, tense, tool } from './session';
import { sound } from '../audio/sound';

const HOLD_MS = 340;
const ARROWS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };

interface Finger { x: number; y: number; x0: number; y0: number; button: number; kind: string }

/** How far the browser is zoomed in, which scales scroll distances but not wheelDelta. */
const pageZoom = () => {
  const z = outerWidth / innerWidth;
  return z > 0.24 && z < 5.2 ? z : 1;
};

/** Tell a trackpad from a wheel by how it scrolls. Exported for tests. */
export function looksLikeTrackpad(e: { deltaMode: number; deltaX: number; deltaY: number; wheelDeltaY?: number }, zoom = 1): boolean | null {
  if (e.deltaMode !== 0) return false;
  if (e.deltaX !== 0 && e.deltaY !== 0) return true;
  const w = e.wheelDeltaY;
  if (w && e.deltaY) {
    // Trackpads report 3 per pixel, times the page zoom. Wheels report steps of 120 whatever the distance.
    const ratio = -w / e.deltaY;
    const fine = [1, zoom].some((z) => Math.abs(ratio / (3 * z) - 1) < 0.04);
    if (!fine && Math.abs(w) % 120 === 0) return false;
    if (fine && Math.abs(e.deltaY) < 40) return true;
    if (fine) return null;
  }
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
  const pick = (x: number, y: number, blunt = false) => stage.pick(...ndc(x, y), blunt);
  const playing = () => screen.value === 'play' && !panel.value && !blind.value;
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
  const setCursor = (i: number) => { cursor = i; stage.hover(i, i >= 0); };
  /** Forget whatever was going on: the board it was meant for is gone. */
  const abandon = () => {
    cancelHold();
    mode = fingers.size ? 'spent' : 'idle';
    downOn = -1;
    cursor = -1;
    rig.release();
    canvas.classList.remove('grabbing');
  };
  effect(() => { if (board.value) abandon(); });
  effect(() => { void spread.value; if (cursor >= 0 && !stage.reachable(cursor)) setCursor(-1); });
  /** The last click that opened something. A second one right on top of it is half of a double-click. */
  let opened = { t: -1e9, x: 0, y: 0 };

  canvas.addEventListener('pointerdown', (e) => {
    sound.unlock();
    if (!playing()) return;
    canvas.setPointerCapture(e.pointerId);
    pointer.value = e.pointerType === 'touch' ? 'touch' : pointer.value === 'touch' ? (/Mac/.test(navigator.userAgent) ? 'trackpad' : 'mouse') : pointer.value;
    // The first cube is safe wherever it is, so a new board never has to come to rest first.
    const wasSpinning = rig.spinning || (rig.turning && session.game.placed);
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
    downOn = pick(e.clientX, e.clientY, e.pointerType === 'touch');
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
      cursor = -1;
      stage.hover(-1);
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
    // What was pressed is what was meant, even if the view was still gliding or the hand slipped a little.
    const i = downOn;
    if (i >= 0 && !stage.reachable(i)) return;
    if (e.timeStamp - opened.t < 400 && Math.hypot(f.x - opened.x, f.y - opened.y) < 12) return;
    if (f.button === 0 && i >= 0 && (session.game.canChord(i) || (tool.value === 'open' && session.game.state[i] === 0))) opened = { t: e.timeStamp, x: f.x, y: f.y };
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
    if (!playing()) return;
    const at = ndc(e.clientX, e.clientY);
    const unit = e.deltaMode === 1 ? 18 : e.deltaMode === 2 ? 400 : 1;
    const dx = e.deltaX * unit, dy = e.deltaY * unit;
    rig.halt();
    if (e.ctrlKey || e.metaKey) return rig.zoomBy(Math.exp(Math.max(-60, Math.min(60, dy)) * 0.0105), ...at);
    const want = settings.value.scroll;
    if (want !== 'auto') wheelKind = want;
    else {
      const pad = looksLikeTrackpad(e as unknown as Parameters<typeof looksLikeTrackpad>[0], pageZoom());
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
      if (session.clearHint()) return;
      panel.value = 'pause';
      return;
    }
    // Letters typed into a field are only letters.
    if (el.matches?.('input:not([type=range]), textarea')) return;
    if (k === 'm') return e.repeat ? undefined : session.mute();
    if (!playing()) return;
    if (k === 'n') return e.repeat ? undefined : session.again();
    if (result.value) return;
    // Let a focused button or slider keep its own keys.
    const control = el.closest?.('button, input, [role=slider]');
    if (control && (k === ' ' || k === 'Enter' || k.startsWith('Arrow'))) return;
    const aimed = hovering && mouse && cursor < 0 ? pick(mouse.x, mouse.y) : cursor;
    const target = aimed >= 0 && stage.reachable(aimed) ? aimed : -1;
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
      case 'z': session.isolate(target); break;
      case 'h': session.askHint(); break;
      case 'x': session.setSpread(spread.value ? 0 : 0.7); break;
      case 'c': rig.resetView(); break;
      case 't': tool.value = tool.value === 'open' ? 'mark' : 'open'; break;
      case '?': panel.value = 'help'; break;
      case '+': case '=': rig.zoomBy(0.86); break;
      case '-': rig.zoomBy(1.16); break;
    }
  });
  addEventListener('keyup', (e) => held.delete(e.key.toLowerCase()));
  addEventListener('blur', () => { held.clear(); fingers.clear(); abandon(); });
  // A button clicked with the mouse should not hold on to the keyboard: Space belongs to the cube being pointed at.
  addEventListener('click', (e) => {
    const b = e.detail && e.target instanceof Element ? e.target.closest<HTMLElement>('#ui button') : null;
    if (b && !b.closest('dialog')) b.blur();
  });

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
