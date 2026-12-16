/**
 * The recent states of one remote ship, played back slightly in the past so motion is smooth despite
 * snapshots arriving about 20 times a second: between two states we interpolate, past the newest we
 * extrapolate a short way from its speed. Pure: pass in times.
 */
export const INTERP_DELAY_MS = 100;          // render this far behind the newest data
const KEEP = 30;
const MAX_EXTRAPOLATE_MS = 250;
const BLEND = ['s', 'x', 'y', 'vs', 'vx', 'vy', 'pitch', 'heading', 'roll', 'spin', 'boost'];
const NEAREST = ['drift'];

export class SnapshotBuffer {
  constructor() { this.states = []; }

  /** Add a state stamped with the server time `at` (ms). Out-of-order and duplicate stamps are dropped. */
  push(at, state) {
    const last = this.states[this.states.length - 1];
    if (last && at <= last.at) return;
    this.states.push({ at, ...state });
    if (this.states.length > KEEP) this.states.shift();
  }

  get latest() { return this.states[this.states.length - 1] ?? null; }

  /**
   * The ship's state at server time `t` (ms), or null if nothing has arrived.
   * `tempoScale` converts real seconds to sim seconds for extrapolating (bpm / 120).
   */
  sample(t, tempoScale = 1) {
    const list = this.states;
    if (!list.length) return null;
    if (t <= list[0].at) return { ...list[0] };
    const last = list[list.length - 1];
    if (t >= last.at) {
      const ahead = Math.min(t - last.at, MAX_EXTRAPOLATE_MS) / 1000;
      return { ...last, s: last.s + last.vs * tempoScale * ahead, x: last.x + last.vx * tempoScale * ahead };
    }
    let i = list.length - 2;
    while (i > 0 && list[i].at > t) i--;
    const a = list[i], b = list[i + 1];
    const f = (t - a.at) / (b.at - a.at || 1);
    const out = { at: t };
    for (const key of BLEND) out[key] = a[key] + (b[key] - a[key]) * f;
    for (const key of NEAREST) out[key] = f < 0.5 ? a[key] : b[key];
    return out;
  }
}
