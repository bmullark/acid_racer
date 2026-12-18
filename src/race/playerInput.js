/**
 * Keyboard (or on-screen touch buttons) -> ship input.
 *
 *   arrows / WASD  steer, throttle, brake
 *   SPACE          hop (on the ground). Press again in the air to spin.
 *   SHIFT / Z      spin in the air (hold); on the ground, hold while steering to DRIFT (release for a boost)
 *   SPACE on the whoops: pump on the crests
 *   F              fire the weapon (once you hold enough pints)
 *   E              fire an orb shot ahead (once you hold 3 orbs)
 *
 * The air spin needs a *fresh* press so the same SPACE press that started a
 * hop doesn't also start a (crash-prone) spin.
 */
export class PlayerInput {
  /** @param {{onExit: () => void, onRestart: () => void, isAirborne: () => boolean}} handlers */
  constructor(handlers) {
    this.handlers = handlers;
    this.keys = {};
    this.hopQueued = false;
    this.fireQueued = false;
    this.boltQueued = false;
    this.spaceFresh = false;
    this.onKey = (e) => this.handleKey(e);
  }

  attach() { window.addEventListener('keydown', this.onKey); window.addEventListener('keyup', this.onKey); }
  detach() { window.removeEventListener('keydown', this.onKey); window.removeEventListener('keyup', this.onKey); }

  /** Forget held keys and queued presses (new race). */
  reset() { this.keys = {}; this.hopQueued = false; this.fireQueued = false; this.boltQueued = false; this.spaceFresh = false; }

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
    if (!down) return;
    if (code === 'Escape') this.handlers.onExit();
    if (code === 'KeyR') this.handlers.onRestart();
    if (repeat) return;
    if (code === 'KeyF') this.fireQueued = true;
    if (code === 'KeyE') this.boltQueued = true;
    if (code === 'Space') {
      this.hopQueued = true;
      this.spaceFresh = this.handlers.isAirborne();
    }
  }

  /** The ship input for this sim step. Consumes a queued hop. */
  read() {
    const k = this.keys;
    const left = k.ArrowLeft || k.KeyA, right = k.ArrowRight || k.KeyD;
    const up = k.ArrowUp || k.KeyW, down = k.ArrowDown || k.KeyS;
    const hop = this.hopQueued;
    this.hopQueued = false;
    const fire = this.fireQueued;
    this.fireQueued = false;
    const bolt = this.boltQueued;
    this.boltQueued = false;
    return {
      steer: (right ? 1 : 0) - (left ? 1 : 0),
      speedMul: 1 + (up ? 0.25 : 0) - (down ? 0.45 : 0),
      trick: !!((k.Space && this.spaceFresh) || k.ShiftLeft || k.ShiftRight),
      drift: !!(k.ShiftLeft || k.ShiftRight || k.KeyZ),
      hop,
      fire,
      bolt,
    };
  }
}
