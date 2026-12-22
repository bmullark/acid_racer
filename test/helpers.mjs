import { Ship } from '../src/sim/ship.js';

export const piece = (type, extra = {}) => ({ type, ...extra });
export const pieces = (...types) => types.map((t) => piece(t));

/**
 * Drive a ship around a track with `drive(ship, t)` returning its input.
 * Returns counts of the events we care about. `bpm` scales sim time like the race does. `ship` drives a given ship (an AI's).
 */
export function runShip(track, drive, { bpm = 120, start = 4, startSpeed = 0, maxSeconds = 400, ship = new Ship('test', { isPlayer: true }) } = {}) {
  ship.reset(start, 0);
  ship.vs = startSpeed;
  const counts = { crash: 0, boost: 0, land: 0, respawn: 0, trick: 0, hop: 0, pint: 0 };
  const dt = (1 / 60) * (bpm / 120);
  let t = 0;
  while (!ship.finished && t < maxSeconds) {
    ship.step(dt, drive(ship, t), track);
    for (const e of ship.events) {
      if (e.type in counts) counts[e.type]++;
      if (e.type === 'pickup' && e.kind === 'pint') counts.pint++;
    }
    ship.events.length = 0;
    t += 1 / 60;
  }
  return { ship, seconds: t, ...counts };
}

export const cruise = () => ({ steer: 0, speedMul: 1, trick: false });
