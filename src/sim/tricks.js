import { TAU, TRICK_HOLD_PER_SPIN } from './constants.js';

const SPIN_RATE = 9.5;          // rad / sim-second while spinning
const SPIN_START_AIRTIME = 0.15;

/**
 * Air tricks: hold to spin, let go and the rotation finishes on its own, land
 * aligned (and having spun enough) for a boost - otherwise it is a crash.
 */
export function updateSpin(ship, dt, wantsSpin) {
  if (ship.airTime <= SPIN_START_AIRTIME) return;
  if (wantsSpin) {
    ship.spin += SPIN_RATE * dt;
  } else if (ship.spin > 0.05) {
    const target = Math.ceil(ship.spin / TAU - 1e-6) * TAU;
    ship.spin = Math.min(target, ship.spin + SPIN_RATE * dt);
  }
}

/** Called on touchdown. Returns nothing; emits 'trick' or crashes the ship. */
export function resolveLanding(ship, events) {
  if (ship.spin > 1.2) {
    const remainder = ((ship.spin % TAU) + TAU) % TAU;
    const aligned = remainder < 1 || remainder > TAU - 1;
    if (aligned && ship.spin >= 5) {
      const spins = Math.round(ship.spin / TAU);
      ship.boostEnv = Math.min(1.3, ship.stats.trick > 1 ? 1 + 0.15 * (ship.stats.trick - 1) : 1);      // showoffs get a bigger kick
      ship.trickPeak = ship.boostEnv;
      ship.trickHold = (spins - 1) * TRICK_HOLD_PER_SPIN;                                               // a combo of spins boosts for longer
      ship.trickScore += Math.round((ship.spin / TAU) * 500 * ship.stats.trick);
      events.push({ type: 'trick', spins });
    } else {
      ship.crash(0.7, events, 'botched');
    }
  }
  ship.spin = 0;
}

/** Each frame: while a spin combo's hold lasts, the trick's boost stays at its peak instead of decaying. */
export function holdTrickBoost(ship, dt) {
  if (ship.trickHold <= 0) return;
  ship.trickHold -= dt;
  ship.boostEnv = Math.max(ship.boostEnv, ship.trickPeak);
}
