import { V0 } from './constants.js';

/**
 * Drifting, Crash Team Racing style. Hold the drift key (Shift or Z) while steering at speed and the
 * craft slides into the corner, nose pointed inside it; the longer you hold the slide, the higher the
 * charge tier you build (blue, orange, pink). Let go and you get a boost for the tier you reached.
 * Steering further into the slide charges faster; steering out of it stalls the charge, and keeping that up
 * throws the craft into a slide the other way.
 *
 * Pure simulation: state lives on `ship.drift`, events go onto `ship.events`.
 */
export const DRIFT_MIN_SPEED = V0 * 0.5;      // below this a drift can't start or continue
export const DRIFT_MIN_STEER = 0.12;          // how hard you must be steering to start one: a small lean of the thumb is enough
export const DRIFT_TIERS = [0.5, 1.3, 2.2];   // seconds of (weighted) slide to reach tiers 1, 2, 3
export const DRIFT_BOOSTS = [0.5, 0.85, 1.2]; // boost for releasing at each tier
export const DRIFT_PUSH = 15;                 // sideways acceleration into the slide
export const DRIFT_GRIP = 0.9;                // lateral damping while drifting (3 normally: the slide is the point)
export const DRIFT_STEER = 0.7;               // steering authority while drifting
const STEER_MEMORY = 0.25;                    // seconds: steer, then press drift just after straightening up, and it still counts
const DEEPER = 0.2;                           // steering past this, either way, counts as into or out of the slide
const SWITCH_STEER = 0.5;                     // steering out of the slide this hard ...
const SWITCH_SECONDS = 0.45;                  // ... for this long throws it the other way (a tap only corrects the line)
const AIR_GRACE = 0.5;                        // a crest or a small jump in a drift doesn't end it

export const newDrift = () => ({ on: false, dir: 0, charge: 0, tier: 0, air: 0, against: 0, lastDir: 0, lastSteer: Infinity });

/** Tier (0-3) for a charge value. */
export const tierFor = (charge) => DRIFT_TIERS.filter((t) => charge >= t).length;

/** Advance the drift one step. `input` = { steer, drift }. Call before the lateral physics. */
export function updateDrift(ship, dt, input) {
  const d = ship.drift;
  const wants = !!input.drift && ship.grounded && !ship.finished && ship.vs >= DRIFT_MIN_SPEED;
  d.lastSteer += dt;
  if (Math.abs(input.steer) >= DRIFT_MIN_STEER) { d.lastDir = Math.sign(input.steer); d.lastSteer = 0; }
  if (!d.on) {
    if (wants && d.lastSteer <= STEER_MEMORY) {
      Object.assign(d, { on: true, dir: d.lastDir, charge: 0, tier: 0, air: 0, against: 0 });
      ship.events.push({ type: 'driftStart', dir: d.dir });
    }
    return;
  }
  d.air = ship.grounded ? 0 : d.air + dt;
  if (!input.drift || ship.vs < DRIFT_MIN_SPEED * 0.8 || d.air > AIR_GRACE || ship.finished) { endDrift(ship); return; }
  const into = input.steer * d.dir;                           // +1 steering deeper into the slide, -1 fighting it
  d.against = into <= -SWITCH_STEER ? d.against + dt : 0;
  if (d.against > SWITCH_SECONDS) { endDrift(ship); return; }  // still held and steering, so the next step starts the new slide
  if (!ship.grounded) return;
  const rate = into > DEEPER ? 1.5 : into < -DEEPER ? 0.25 : 1;
  d.charge += dt * rate * ship.stats.drift;
  const tier = tierFor(d.charge);
  if (tier > d.tier) { d.tier = tier; ship.events.push({ type: 'driftTier', tier }); }
}

/** Let go (or lose the slide): a boost for the tier reached. */
export function endDrift(ship, { boost = true } = {}) {
  const d = ship.drift;
  if (!d.on) return;
  if (boost && d.tier > 0) {
    ship.boostEnv = Math.max(ship.boostEnv, Math.min(1.3, DRIFT_BOOSTS[d.tier - 1] * ship.stats.boost));
    ship.events.push({ type: 'driftBoost', tier: d.tier });
  }
  Object.assign(d, { on: false, dir: 0, charge: 0, tier: 0, air: 0, against: 0 });
}

/** How the slide changes the lateral physics: { push, grip, steer }. */
export function driftPhysics(ship) {
  const d = ship.drift;
  return d.on ? { push: d.dir * DRIFT_PUSH, grip: DRIFT_GRIP, steer: DRIFT_STEER } : { push: 0, grip: 3, steer: 1 };
}
