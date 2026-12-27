import { MathUtils, PerspectiveCamera, Vector3 } from 'three';

const { clamp, damp } = MathUtils;
const PITCH_LIMIT = 1.5;
const FOV = 30;

/** Screen edges covered by interface, in CSS pixels. A negative left means the right edge. */
export interface Pad { top: number; bottom: number; left: number }

/**
 * Turntable camera. Input moves a goal; the camera chases it with frame-rate independent damping,
 * so every input device feels the same at 60 and 120 Hz.
 */
/** How tightly the view follows when the player moves it. Anything slower is the game moving it. */
const HAND = 26;
/** A flick, in radians per second. Slower than SLOW is setting the block down, not throwing it. The fastest carries on for FAST / DRAG, some 75 degrees, and rests within a second. */
const SLOW = 0.5, FAST = 6.5, DRAG = 5;

export class Rig {
  readonly camera = new PerspectiveCamera(FOV, 1, 0.5, 400);
  yaw = 0.62;
  pitch = 0.5;
  private goalYaw = 0.62;
  private goalPitch = 0.5;
  private vYaw = 0;
  private vPitch = 0;
  private zoom = 1;
  private goalZoom = 1;
  readonly target = new Vector3();
  private readonly goalTarget = new Vector3();
  private radius = 5;
  private goalRadius = 5;
  private readonly half = new Vector3(1, 1, 1);
  private aspect = 1;
  private pad = { top: 0, bottom: 0, left: 0 };
  private goalPad = { top: 0, bottom: 0, left: 0 };
  private trauma = 0;
  private grabbed = false;
  private follow = HAND;
  drift = 0;
  reduced = false;
  private readonly tmp = new Vector3();
  private readonly right = new Vector3();
  private readonly up = new Vector3();

  /** Glide: the page is the same size, only the free part of it changed. */
  resize(w: number, h: number, pad: Pad, glide = false) {
    this.aspect = w / h;
    this.goalPad = { top: pad.top / h, bottom: pad.bottom / h, left: pad.left / w };
    if (!glide || this.reduced) this.pad = { ...this.goalPad };
    // Clicks are matched against this matrix, also before the next frame is drawn.
    this.project();
  }

  /** Tell the rig how large the board is, in world units. */
  frame(size: Vector3, instant = false) {
    this.half.copy(size).multiplyScalar(0.5);
    this.goalRadius = this.half.length();
    if (instant) this.radius = this.goalRadius;
  }

  /** Distance at which the whole board fits the free part of the screen. */
  get fitDistance() {
    const v = Math.tan((FOV * Math.PI) / 360);
    const room = Math.max(0.15, 1 - this.pad.top - this.pad.bottom);
    const s = Math.min(v * room, v * this.aspect * 0.94 * (1 - Math.abs(this.pad.left)));
    return (this.radius * 0.94) / Math.sin(Math.atan(s));
  }
  /** How near to its goal the view can get. A narrow screen needs more room. */
  get closest() { return 5 * Math.min(1, this.aspect) ** -0.6; }
  get distance() {
    return this.fitDistance * this.zoom;
  }
  get zoomLevel() {
    return 1 / this.goalZoom;
  }
  get spinning() {
    return Math.abs(this.vYaw) + Math.abs(this.vPitch) > 0.9;
  }
  /** Moving by itself, to show something or to go home. What is under the pointer now is not what was a moment ago. */
  get turning() {
    return this.follow !== HAND && (Math.abs(this.goalYaw - this.yaw) + Math.abs(this.goalPitch - this.pitch) > 0.015 ||
      Math.abs(this.goalZoom / this.zoom - 1) > 0.015 || this.goalTarget.distanceToSquared(this.target) > 0.004);
  }
  get settled() {
    return !this.grabbed && Math.abs(this.vYaw) + Math.abs(this.vPitch) < 1e-3 && this.trauma < 1e-3 && !this.drift &&
      Math.abs(this.goalYaw - this.yaw) + Math.abs(this.goalPitch - this.pitch) < 2e-4 &&
      Math.abs(this.goalZoom - this.zoom) < 2e-4 && Math.abs(this.goalRadius - this.radius) < 1e-3 &&
      this.goalTarget.distanceToSquared(this.target) < 1e-7 && this.shifting < 2e-4;
  }

  private get shifting() {
    return Math.abs(this.goalPad.top - this.pad.top) + Math.abs(this.goalPad.bottom - this.pad.bottom) + Math.abs(this.goalPad.left - this.pad.left);
  }

  grab() {
    this.grabbed = true;
    this.vYaw = this.vPitch = 0;
    this.goalYaw = this.yaw;
    this.goalPitch = this.pitch;
  }
  /** Let go with a flick speed in radians per second. */
  release(vYaw = 0, vPitch = 0) {
    this.grabbed = false;
    if (this.reduced) return;
    const v = Math.hypot(vYaw, vPitch), keep = v > SLOW ? Math.min(v - SLOW, FAST) / v : 0;
    this.vYaw = vYaw * keep;
    this.vPitch = vPitch * keep;
  }
  halt() {
    this.vYaw = this.vPitch = 0;
  }
  orbit(dYaw: number, dPitch: number) {
    this.follow = HAND;
    this.goalYaw += dYaw;
    this.goalPitch = clamp(this.goalPitch + dPitch, -PITCH_LIMIT, PITCH_LIMIT);
  }

  /** factor < 1 moves closer. nx, ny: the screen point (-1..1) to keep still. */
  zoomBy(factor: number, nx = 0, ny = 0) {
    this.follow = HAND;
    const before = this.goalZoom;
    // Close enough to read one cube, never inside it.
    this.goalZoom = clamp(before * factor, Math.min(before, this.closest / this.fitDistance), 1.5);
    const real = this.goalZoom / before;
    this.axes();
    const s = this.fitDistance * before * Math.tan((FOV * Math.PI) / 360) * (1 - real);
    if (real < 1) {
      this.goalTarget.addScaledVector(this.right, nx * s * this.aspect).addScaledVector(this.up, ny * s);
    } else {
      // Zooming out eases back to the middle in step with the zoom, so a jittery pinch does not undo a slide.
      this.goalTarget.multiplyScalar(real ** -1.6);
    }
    this.leash();
  }
  /** Slide the view by a screen distance given in fractions of the screen height. */
  pan(dx: number, dy: number) {
    this.follow = HAND;
    this.axes();
    const s = 2 * this.distance * Math.tan((FOV * Math.PI) / 360);
    this.goalTarget.addScaledVector(this.right, -dx * s).addScaledVector(this.up, dy * s);
    this.leash();
    this.target.copy(this.goalTarget);
  }
  private leash() {
    for (const a of ['x', 'y', 'z'] as const)
      this.goalTarget[a] = clamp(this.goalTarget[a], -this.half[a], this.half[a]);
  }

  /** Glide to look at a point, close enough to read its surroundings. */
  lookAt(p: Vector3, span: number) {
    this.follow = 9;
    this.goalTarget.copy(p);
    const want = span / Math.sin(Math.atan(Math.tan((FOV * Math.PI) / 360) * Math.min(1, this.aspect))) / this.fitDistance;
    this.goalZoom = clamp(Math.min(want, this.goalZoom), 0.16, 1.5);
  }
  home(zoom = 1) {
    this.follow = 9;
    this.goalTarget.set(0, 0, 0);
    this.goalZoom = zoom;
  }
  resetView() {
    this.halt();
    this.home();
    const turn = Math.PI * 2;
    this.goalYaw = Math.round((this.yaw - 0.62) / turn) * turn + 0.62;
    this.goalPitch = 0.5;
  }
  /** Swing round to a direction, the short way. */
  face(yaw: number, pitch: number) {
    this.halt();
    this.follow = 7;
    const turn = Math.PI * 2;
    this.goalYaw = yaw + Math.round((this.yaw - yaw) / turn) * turn;
    this.goalPitch = clamp(pitch, -PITCH_LIMIT, PITCH_LIMIT);
  }
  /** Where the view rests, to come back to after a visit elsewhere. */
  bookmark() {
    return { target: this.goalTarget.clone(), zoom: this.goalZoom };
  }
  restore(b: { target: Vector3; zoom: number }) {
    this.follow = 9;
    this.goalTarget.copy(b.target);
    this.goalZoom = b.zoom;
  }

  shake(amount: number) {
    if (!this.reduced) this.trauma = Math.min(1, this.trauma + amount);
  }

  private axes() {
    this.right.setFromMatrixColumn(this.camera.matrixWorld, 0);
    this.up.setFromMatrixColumn(this.camera.matrixWorld, 1);
  }

  private project() {
    const c = this.camera, d = this.distance;
    // Centre the board in the space between the top bar and the dock.
    const shift = (this.pad.bottom - this.pad.top) / 2;
    c.aspect = this.aspect;
    c.near = Math.max(0.1, d - this.radius * 4);
    c.far = d + this.radius * 8 + 60;
    c.updateProjectionMatrix();
    c.projectionMatrix.elements[9]! -= shift * 2;
    c.projectionMatrix.elements[8]! -= this.pad.left;
    c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
  }

  update(dt: number, time: number) {
    if (!this.grabbed) {
      this.goalYaw += (this.vYaw + this.drift) * dt;
      this.goalPitch = clamp(this.goalPitch + this.vPitch * dt, -PITCH_LIMIT, PITCH_LIMIT);
      const f = Math.exp(-DRAG * dt);
      this.vYaw *= f;
      this.vPitch *= f;
      if (Math.abs(this.vYaw) + Math.abs(this.vPitch) < 0.01) this.vYaw = this.vPitch = 0;
    }
    const k = this.follow;
    const spin = this.grabbed ? 40 : k;
    this.yaw = damp(this.yaw, this.goalYaw, spin, dt);
    this.pitch = damp(this.pitch, this.goalPitch, spin, dt);
    this.zoom = damp(this.zoom, this.goalZoom, Math.min(k, 16), dt);
    this.radius = damp(this.radius, this.goalRadius, 9, dt);
    this.target.lerp(this.goalTarget, 1 - Math.exp(-Math.min(k, 14) * dt));
    this.trauma = Math.max(0, this.trauma - dt * 0.9);
    if (this.shifting) for (const e of ['top', 'bottom', 'left'] as const) this.pad[e] = damp(this.pad[e], this.goalPad[e], 9, dt);

    const d = this.distance;
    const cp = Math.cos(this.pitch);
    this.tmp.set(Math.sin(this.yaw) * cp, Math.sin(this.pitch), Math.cos(this.yaw) * cp).multiplyScalar(d);
    const c = this.camera;
    c.position.copy(this.target).add(this.tmp);
    c.lookAt(this.target);
    if (this.trauma > 0) {
      const s = this.trauma * this.trauma;
      c.rotateX(Math.sin(time * 61) * 0.014 * s);
      c.rotateY(Math.sin(time * 53 + 2) * 0.014 * s);
      c.rotateZ(Math.sin(time * 47 + 4) * 0.022 * s);
    }
    this.project();
    c.updateMatrixWorld();
  }
}
