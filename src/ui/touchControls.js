import { el } from '../util/dom.js';
import { fullscreenButton } from './fullscreen.js';
import { TouchStick } from './touchStick.js';

/** True on phones and tablets (a touchscreen is the main pointer), or with `?touch` in the address for testing. */
export const isTouchDevice = () =>
  /[?&]touch\b/.test(location.search) || (window.matchMedia?.('(pointer: coarse)').matches ?? false);

/**
 * The on-screen controls, shown during a race on touch devices. Two thumbs, nothing in the middle:
 *
 *   left thumb   a floating stick anywhere on the left half: sideways steers, pull down brakes
 *   right thumb  a small arc in the corner: DRIFT (hold, release to boost), HOP, ORB, REAR
 *
 * The throttle is held for you (the AI always holds it and the tracks are timed at that pace), so the right
 * thumb is free for tricks. ORB is the keyboard's F; REAR is a virtual 'RearFire' code so it does not brake.
 * DRIFT is Z and not Shift, which would also spin the craft when pressed just before a landing (HOP is the spin here).
 * Buttons hold the same key codes the keyboard uses on the PlayerInput, so the ship cannot tell the difference.
 */
const BUTTONS = [
  { code: 'KeyZ', label: 'DRIFT', slot: 'drift' },
  { code: 'Space', label: 'HOP', slot: 'hop' },
  { code: 'KeyF', label: 'ORB', slot: 'orb' },
  { code: 'RearFire', label: 'REAR', slot: 'rear' },
];

export class TouchControls {
  /** @param {import('../race/playerInput.js').PlayerInput} input @param {() => void} onExit */
  constructor(input, onExit) {
    this.input = input;
    this.root = el('div', { id: 'touch-ui', class: 'hidden' });
    let braking = false;
    this.stick = new TouchStick({
      onChange: ({ steer, brake }) => {
        input.setAnalogSteer(steer);
        if (brake !== braking) input.setKey('ArrowDown', (braking = brake));
      },
    });
    const actions = el('div', { class: 'touch-actions' }, ...BUTTONS.map((b) => this.makeButton(b)));
    const top = el('div', { class: 'touch-top' }, el('button', { class: 'exit-btn' }, 'EXIT'));
    top.firstChild.addEventListener('click', onExit);
    const fs = fullscreenButton({ iconOnly: true });
    if (fs) top.append(fs);
    this.root.append(this.stick.root, actions, top);
  }

  makeButton({ code, label, slot }) {
    const button = el('button', { class: `touch-btn ${slot}`, 'data-code': code }, label);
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

  /** Show for a race, hide after; lets go of anything still held and turns the held-for-you throttle on or off. */
  setActive(on) {
    this.root.classList.toggle('hidden', !on);
    document.body.classList.toggle('touch-race', on);
    this.input.autoThrottle = on;
    if (on) return;
    if (this.stick.pointer !== null) this.stick.release();
    for (const b of this.root.querySelectorAll('.held')) {
      b.classList.remove('held');
      this.input.setKey(b.dataset.code, false);
    }
  }
}
