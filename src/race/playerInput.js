import { THROTTLE, BRAKE } from '../sim/constants.js';

/**
 * Keyboard (or the on-screen touch stick and buttons) -> ship input.
 *
 *   arrows / WASD  steer, throttle, brake
 *   SPACE          hop (on the ground). Press again in the air to spin.
 *   SHIFT / Z      on the ground, hold while steering to DRIFT (release for a boost). SHIFT pressed in the air spins (hold)
 *   SPACE on the whoops: pump on the crests
 *   F              tap: an orb shot straight ahead (one orb each)
 *   F + BACK       the track's rear weapon (the pint exhaust ...), either key first
 *   R              retry, only once the race is over (mid-race it was too easy to hit by accident)
 *
 * The air spin needs a *fresh* press so the same SPACE press that started a
 * hop doesn't also start a (crash-prone) spin, nor a SHIFT held through a drift as it goes over a crest.
 *
 * A tap of F fires on release, so that pressing BACK while F is still down can turn it into the rear weapon
 * instead; with BACK already held, F fires the rear weapon at once.
 */
const BACK_KEYS = ['ArrowDown', 'KeyS'];
const SHIFT_KEYS = ['ShiftLeft', 'ShiftRight'];

export class PlayerInput {
  /** @param {{onExit: () => void, onRestart: () => void, isAirborne: () => boolean}} handlers */
  constructor(handlers) {
    this.handlers = handlers;
    this.keys = {};
    this.hopQueued = false;
    this.fireQueued = false;
    this.boltQueued = false;
    this.fPending = false;
    this.spaceFresh = false;
    this.shiftFresh = false;
    this.analogSteer = 0;          // the touch stick, -1..1; arrow keys win when held
    this.autoThrottle = false;     // touch races hold the throttle for you (the right thumb has tricks to do)
    this.onKey = (e) => this.handleKey(e);
  }

  attach() { window.addEventListener('keydown', this.onKey); window.addEventListener('keyup', this.onKey); }
  detach() { window.removeEventListener('keydown', this.onKey); window.removeEventListener('keyup', this.onKey); }

  /** Forget held keys and queued presses (new race). */
  reset() { this.keys = {}; this.hopQueued = false; this.fireQueued = false; this.boltQueued = false; this.fPending = false; this.spaceFresh = false; this.shiftFresh = false; this.analogSteer = 0; }

  handleKey(e) {
    this.setKey(e.code, e.type === 'keydown', e.repeat);
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
  }

  /**
   * Press or release one control by key code. The keyboard calls this from `handleKey`, and the on-screen
   * touch buttons (ui/touchControls.js) call it directly, so both drive the ship the same way.
   */
  setKey(code, down, repeat = false) {
    this.keys[code] = down;
    if (!down) {
      if (code === 'KeyF' && this.fPending) { this.fPending = false; this.boltQueued = true; }
      return;
    }
    if (code === 'Escape') this.handlers.onExit();
    if (code === 'KeyR') this.handlers.onRestart();
    if (repeat) return;
    const backHeld = BACK_KEYS.some((k) => this.keys[k]);
    if (code === 'RearFire') this.fireQueued = true;
    if (code === 'KeyF') {
      if (backHeld) this.fireQueued = true;
      else this.fPending = true;
    }
    if (BACK_KEYS.includes(code) && this.fPending) { this.fPending = false; this.fireQueued = true; }
    if (SHIFT_KEYS.includes(code)) this.shiftFresh = this.handlers.isAirborne();
    if (code === 'Space') {
      this.hopQueued = true;
      this.spaceFresh = this.handlers.isAirborne();
    }
  }

  /** Analog steering from the touch stick, -1 (full left) .. 1 (full right). */
  setAnalogSteer(value) { this.analogSteer = Math.max(-1, Math.min(1, value)); }

  /** The ship input for this sim step. Consumes a queued hop. */
  read() {
    const k = this.keys;
    const left = k.ArrowLeft || k.KeyA, right = k.ArrowRight || k.KeyD;
    const up = k.ArrowUp || k.KeyW, down = k.ArrowDown || k.KeyS;
    const shift = k.ShiftLeft || k.ShiftRight;
    if (!this.handlers.isAirborne()) this.shiftFresh = false;       // back on the road: from here a held SHIFT is a drift
    const hop = this.hopQueued;
    this.hopQueued = false;
    const fire = this.fireQueued;
    this.fireQueued = false;
    const bolt = this.boltQueued;
    this.boltQueued = false;
    return {
      steer: left || right ? (right ? 1 : 0) - (left ? 1 : 0) : this.analogSteer,
      speedMul: (up || (this.autoThrottle && !down) ? THROTTLE : 1) - (down ? BRAKE : 0),
      trick: !!((k.Space && this.spaceFresh) || (shift && this.shiftFresh)),
      drift: !!(shift || k.KeyZ),
      hop,
      fire,
      bolt,
    };
  }
}
