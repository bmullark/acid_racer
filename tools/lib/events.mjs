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

/**
 * Another song's packed events, for a song with no Ableton set: they give its orbs and road some texture,
 * though they follow the other song's arrangement. Looped (by whole 16-bar phrases) if it is shorter, cut to length.
 */
export function borrowEvents(source, totalBeats) {
  const out = { tick: source.tick };
  const sourceBeats = Math.max(...ROLES.flatMap((r) => (source[r] || []).map((e) => (Array.isArray(e) ? e[0] : e) * source.tick)), 0);
  const period = Math.max(64, Math.ceil(sourceBeats / 64) * 64) / source.tick;        // in ticks
  const last = totalBeats / source.tick;
  for (const role of ROLES) {
    const list = source[role] || [];
    const looped = [];
    for (let base = 0; base < last; base += period) {
      for (const e of list) {
        const t = (Array.isArray(e) ? e[0] : e) + base;
        if (t < last) looped.push(Array.isArray(e) ? [t, e[1]] : t);
      }
    }
    out[role] = looped;
  }
  return out;
}
