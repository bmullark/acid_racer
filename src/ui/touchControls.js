import { el } from '../util/dom.js';
import { fullscreenButton } from './fullscreen.js';

/** True on phones and tablets (a touchscreen is the main pointer), or with `?touch` in the address for testing. */
export const isTouchDevice = () =>
  /[?&]touch\b/.test(location.search) || (window.matchMedia?.('(pointer: coarse)').matches ?? false);

/**
 * The on-screen controls, shown during a race on touch devices.
 *
 *   left thumb   [ ◀ ] [ ▶ ]            steer
 *   right thumb  HOP  DRIFT  FIRE       one button each, plus GAS / BRAKE above them
 *
 * Every button just holds a key code down on the PlayerInput (the same codes the keyboard uses), so the
 * ship cannot tell the difference. Buttons track their own pointer, so several can be held at once.
 */
const BUTTONS = [
  { code: 'ArrowLeft', label: '◀', area: 'steer', class: 'steer' },
  { code: 'ArrowRight', label: '▶', area: 'steer', class: 'steer' },
  { code: 'ArrowUp', label: 'BOOST', area: 'pedals' },
  { code: 'ArrowDown', label: 'BRAKE', area: 'pedals' },
  { code: 'Space', label: 'HOP', area: 'actions', class: 'big' },
  { code: 'ShiftLeft', label: 'DRIFT', area: 'actions', class: 'big' },
  { code: 'KeyF', label: 'FIRE', area: 'actions', class: 'big' },
];

export class TouchControls {
  /** @param {import('../race/playerInput.js').PlayerInput} input @param {() => void} onExit */
  constructor(input, onExit) {
    this.input = input;
    this.root = el('div', { id: 'touch-ui', class: 'hidden' });
    const areas = {};
    for (const name of ['steer', 'pedals', 'actions']) {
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
