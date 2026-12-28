import { V0, HOVER, PAD_HALF_WIDTH } from '../sim/constants.js';
import { COLORS, HEX, mixColor, rgb } from '../gfx/palette.js';

/**
 * The spray off a drift, like a board carving through snow: a sheet of flecks thrown up from the outside edge of
 * the sliding craft. The harder the slide and the higher its charge tier, the bigger the sheet. Sliding across a
 * boost pad blows it up into a rooster tail for a moment.
 */
const RATE = 520;                      // flecks a second in a full slide with no charge
const SURGE_SECONDS = 0.7;             // how long a boost pad's surge lasts after the craft leaves it
const MIST = 0.14;                     // share of the flecks that are big soft puffs, which turn the rest into a sheet
const SURGE = { rate: 2, reach: 0.8, size: 0.7 };        // what a surge adds, as a share of the ordinary spray
const TIER_COLORS = HEX.driftTier.map(rgb);

/** How big the spray is, about 0.4 (a gentle slide) to 1.9 (a hard, fully charged one); 0 when there is none. */
export function sprayStrength(ship) {
  if (!ship.drift.on || !ship.grounded) return 0;
  const speed = Math.min(1.2, ship.vs / V0);
  return speed * (0.45 + 0.55 * Math.min(1, Math.abs(ship.vx) / 10) + 0.2 * ship.drift.tier);
}

export class DriftSpray {
  constructor(spray) {
    this.spray = spray;
    this.state = new WeakMap();        // ship -> { surge: seconds left, owed: part of a fleck carried to the next frame }
  }

  update(ship, track, dt) {
    const strength = sprayStrength(ship);
    if (!strength) { this.state.delete(ship); return; }
    if (!this.state.has(ship)) this.state.set(ship, { surge: 0, owed: 0 });
    const state = this.state.get(ship);
    const S = track.sample(ship.s, this.S || (this.S = track.makeSample()));
    state.surge = S.pad && Math.abs(ship.x) <= PAD_HALF_WIDTH ? SURGE_SECONDS : Math.max(0, state.surge - dt);
    const surge = state.surge / SURGE_SECONDS;
    state.owed += RATE * strength * (1 + SURGE.rate * surge) * dt;
    const count = Math.floor(state.owed);
    state.owed -= count;
    if (count) this.throwFlecks(ship, track, roadFrame(ship, track, S), count, strength, surge);
  }

  throwFlecks(ship, track, { right, up, ahead }, count, strength, surge) {
    const out = -ship.drift.dir;       // the nose points into the bend, so the spray leaves the other side
    const reach = (0.7 + 0.3 * strength) * (1 + SURGE.reach * surge);
    const charged = ship.drift.tier > 0 ? TIER_COLORS[ship.drift.tier - 1] : COLORS.spray;
    for (let i = 0; i < count; i++) {
      const p = track.worldPos(ship.s - 2.2 + Math.random() * 2.6, ship.x, ship.y);
      const side = out * (0.9 + Math.random() * 0.6), down = -HOVER * 0.85;
      const fling = Math.random();                                   // the furthest out are thrown the highest, which curls the sheet over
      const sideways = out * (3 + fling * 10) * reach, rise = (2.5 + fling * 5 + Math.random() * 3) * reach;
      const along = ship.vs * (0.5 + Math.random() * 0.3);          // it is left behind, but not at once
      const at = (axis) => right[axis] * side + up[axis] * down;
      const v = (axis) => right[axis] * sideways + up[axis] * rise + ahead[axis] * along;
      const color = surge > 0 && Math.random() < 0.35 * surge ? COLORS.pad : mixColor(COLORS.spray, charged, Math.random() * 0.8);
      const mist = Math.random() < MIST;
      const size = (mist ? 0.7 + Math.random() * 0.5 : 0.07 + Math.random() * 0.15) * (1 + SURGE.size * surge);
      this.spray.emit(p.x + at(0), p.y + at(1), p.z + at(2), v(0), v(1), v(2), color, size, 0.45 + Math.random() * 0.4, mist ? 0.22 : 0.95);
    }
  }
}

/** The road's own axes under the craft, in world space, on a bank, in a loop or in a corkscrew. */
function roadFrame(ship, track, S) {
  const sin = Math.sin(S.yaw), cos = Math.cos(S.yaw);
  const tilt = track.dhdx(S, ship.x);
  const [across, climb] = S.roll ? [S.rollC, S.rollS] : [1 / Math.hypot(1, tilt), tilt / Math.hypot(1, tilt)];
  const [level, rise] = S.loop && !S.roll ? [S.nY, -S.nF] : [1 / Math.hypot(1, S.slope), S.slope / Math.hypot(1, S.slope)];
  const right = [cos * across, climb, -sin * across];
  const ahead = [-sin * level, rise, -cos * level];
  const up = [right[1] * ahead[2] - right[2] * ahead[1], right[2] * ahead[0] - right[0] * ahead[2], right[0] * ahead[1] - right[1] * ahead[0]];
  return { right, up, ahead };
}
