import { ROLES } from './roles.mjs';

/**
 * Pack role onsets into the compact form the game loads (public/songs/<id>/events.json).
 * Times become integer ticks of TICK beats (a 16th note); simultaneous hits collapse
 * to one; melodic roles keep their pitch. A Set per role keeps each tick once.
 */
export const TICK = 0.25;
const MELODIC = ['bass', 'synth'];

export function packEvents(byRole, totalBeats) {
  const events = { tick: TICK };
  for (const role of ROLES) {
    const seen = new Map();
    for (const o of byRole[role] || []) {
      const tick = Math.round(o.beat / TICK);
      if (tick < 0 || tick * TICK >= totalBeats) continue;
      const have = seen.get(tick);
      if (!have || (o.pitch ?? 0) > (have.pitch ?? 0)) seen.set(tick, o);   // keep the top note of a chord
    }
    const ticks = [...seen.keys()].sort((a, b) => a - b);
    events[role] = MELODIC.includes(role) ? ticks.map((t) => [t, seen.get(t).pitch]) : ticks;
  }
  return events;
}

/** How many hits of a role fall in each bin of `bin` beats (for the layout generator). */
export function countsPerBin(events, role, bin, totalBeats) {
  const counts = new Float32Array(Math.ceil(totalBeats / bin));
  for (const e of events[role] || []) {
    const beat = (Array.isArray(e) ? e[0] : e) * events.tick;
    const b = Math.floor(beat / bin);
    if (b >= 0 && b < counts.length) counts[b]++;
  }
  return counts;
}
