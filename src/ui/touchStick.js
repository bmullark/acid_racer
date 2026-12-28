import { el } from '../util/dom.js';

/**
 * The left-thumb stick: a floating joystick that appears wherever the thumb lands on the left side of the
 * screen. Sideways steers (analog, so a light touch is a light correction); pulling down brakes.
 * The base follows a thumb that wanders past the rim, so the stick never "runs out" mid-corner.
 */

export const STICK_RADIUS = 56;        // px from the centre to full lock
const DEAD_ZONE = 0.12;                // a resting thumb wobbles; ignore the first 12% of travel
const BRAKE_PULL = 0.6;                // pull down past 60% of the radius to brake: a firm, deliberate gesture,
                                       // and more down than sideways: a thumb steering hard swings in an arc and must not brake

/** Stick offset (px, screen y grows downwards) -> { steer: -1..1, brake }. Pure, for the tests. */
export function stickInput(dx, dy, radius = STICK_RADIUS) {
  const nx = Math.max(-1, Math.min(1, dx / radius));
  const mag = Math.abs(nx);
  const steer = mag <= DEAD_ZONE ? 0 : Math.sign(nx) * (mag - DEAD_ZONE) / (1 - DEAD_ZONE);
  return { steer, brake: dy / radius > BRAKE_PULL && dy > Math.abs(dx) };
}

/** Drag the base so the finger is never further than `radius` from it. Returns the new base. */
export function followFinger(base, finger, radius = STICK_RADIUS) {
  const dx = finger.x - base.x, dy = finger.y - base.y;
  const dist = Math.hypot(dx, dy);
  if (dist <= radius) return base;
  const k = (dist - radius) / dist;
  return { x: base.x + dx * k, y: base.y + dy * k };
}

export class TouchStick {
  /** @param {{ onChange: (state: {steer: number, brake: boolean}) => void }} handlers */
  constructor({ onChange }) {
    this.onChange = onChange;
    this.knob = el('div', { class: 'stick-knob' });
    this.base = el('div', { class: 'stick-base' }, this.knob);
    this.root = el('div', { class: 'stick-zone' }, this.base);
    this.pointer = null;
    this.origin = null;
    this.root.addEventListener('pointerdown', (e) => this.down(e));
    this.root.addEventListener('pointermove', (e) => { if (e.pointerId === this.pointer) this.move(e); });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      this.root.addEventListener(type, (e) => { if (e.pointerId === this.pointer) this.release(); });
    }
    this.root.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  down(e) {
    e.preventDefault();
    if (this.pointer !== null) return;
    this.root.setPointerCapture?.(e.pointerId);
    this.pointer = e.pointerId;
    this.origin = { x: e.clientX, y: e.clientY };
    this.root.classList.add('active');
    this.move(e);
  }

  move(e) {
    const finger = { x: e.clientX, y: e.clientY };
    this.origin = followFinger(this.origin, finger);
    const dx = finger.x - this.origin.x, dy = finger.y - this.origin.y;
    const zone = this.root.getBoundingClientRect();
    this.base.style.left = `${this.origin.x - zone.left}px`;
    this.base.style.top = `${this.origin.y - zone.top}px`;
    this.knob.style.transform = `translate(${dx}px, ${dy}px)`;
    const state = stickInput(dx, dy);
    this.base.classList.toggle('braking', state.brake);
    this.onChange(state);
  }

  /** Let go: the stick goes back to its resting spot and the ship straightens up. */
  release() {
    this.pointer = null;
    this.root.classList.remove('active');
    this.base.classList.remove('braking');
    this.base.style.left = this.base.style.top = '';
    this.knob.style.transform = '';
    this.onChange({ steer: 0, brake: false });
  }
}
