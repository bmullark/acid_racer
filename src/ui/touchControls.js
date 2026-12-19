import { el } from '../util/dom.js';
import { fullscreenButton } from './fullscreen.js';

/** True on phones and tablets (a touchscreen is the main pointer), or with `?touch` in the address for testing. */
export const isTouchDevice = () =>
  /[?&]touch\b/.test(location.search) || (window.matchMedia?.('(pointer: coarse)').matches ?? false);

/**
 * The on-screen controls, shown during a race on touch devices.
 *
 *   touch the left / right half of the screen   steer (slide a finger across the middle to switch sides)
 *   right thumb  HOP  DRIFT  ORB  REAR       one button each, plus GAS / BRAKE above them
 *   (ORB is the keyboard's F; REAR is F + BACK, a virtual 'RearFire' code so it does not brake)
 *
 * Everything just holds a key code down on the PlayerInput (the same codes the keyboard uses), so the
 * ship cannot tell the difference. Each finger is tracked on its own, so several can be held at once.
 */
const BUTTONS = [
  { code: 'ArrowUp', label: 'GAS', area: 'pedals' },
  { code: 'ArrowDown', label: 'BRAKE', area: 'pedals' },
  { code: 'Space', label: 'HOP', area: 'actions', class: 'big' },
  { code: 'ShiftLeft', label: 'DRIFT', area: 'actions', class: 'big' },
  { code: 'KeyF', label: 'ORB', area: 'actions', class: 'big' },
  { code: 'RearFire', label: 'REAR', area: 'actions', class: 'big' },
];

export class TouchControls {
  /** @param {import('../race/playerInput.js').PlayerInput} input @param {() => void} onExit */
  constructor(input, onExit) {
    this.input = input;
    this.root = el('div', { id: 'touch-ui', class: 'hidden' });
    const areas = {};
    this.root.append(this.makeSteerZone());
    for (const name of ['pedals', 'actions']) {
      areas[name] = el('div', { class: `touch-area ${name}` });
      this.root.append(areas[name]);
    }
    for (const b of BUTTONS) areas[b.area].append(this.makeButton(b));
    const top = el('div', { class: 'touch-top' }, el('button', { class: 'exit-btn' }, '✕ EXIT'));
    top.firstChild.addEventListener('click', onExit);
    const fs = fullscreenButton();
    if (fs) top.append(fs);
    this.root.append(top);
  }

  /** A full-screen layer under the buttons: a finger on its left half steers left, on its right half right. */
  makeSteerZone() {
    const zone = el('div', { class: 'steer-zone' });
    const fingers = new Map();                       // pointerId -> 'ArrowLeft' | 'ArrowRight'
    const apply = () => {
      const sides = new Set(fingers.values());
      this.input.setKey('ArrowLeft', sides.has('ArrowLeft'));
      this.input.setKey('ArrowRight', sides.has('ArrowRight'));
    };
    const sideOf = (e) => (e.clientX < window.innerWidth / 2 ? 'ArrowLeft' : 'ArrowRight');
    zone.addEventListener('pointerdown', (e) => {
      zone.setPointerCapture?.(e.pointerId);
      fingers.set(e.pointerId, sideOf(e));
      apply();
      e.preventDefault();
    });
    zone.addEventListener('pointermove', (e) => {
      if (fingers.has(e.pointerId)) { fingers.set(e.pointerId, sideOf(e)); apply(); }
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      zone.addEventListener(type, (e) => { if (fingers.delete(e.pointerId)) apply(); });
    }
    zone.addEventListener('contextmenu', (e) => e.preventDefault());
    return zone;
  }

  makeButton({ code, label, class: cls = '' }) {
    const button = el('button', { class: `touch-btn ${cls}`, 'data-code': code }, label);
    const release = (e) => {
      if (!button.classList.contains('held')) return;
      button.classList.remove('held');
      this.input.setKey(code, false);
      e.preventDefault();
    };
    button.addEventListener('pointerdown', (e) => {
      button.setPointerCapture?.(e.pointerId);
      button.classList.add('held');
      this.input.setKey(code, true);
      e.preventDefault();
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) button.addEventListener(type, release);
    button.addEventListener('contextmenu', (e) => e.preventDefault());
    return button;
  }

  /** Put the controls on the page (inside the race HUD). */
  mount(parent) { parent.append(this.root); }

  /** Show for a race, hide after; also lets go of anything still held. */
  setActive(on) {
    this.root.classList.toggle('hidden', !on);
    document.body.classList.toggle('touch-race', on);
    if (!on) for (const b of this.root.querySelectorAll('.held')) b.classList.remove('held');
  }
}
