import { Ship } from '../sim/ship.js';
import { AIDriver } from '../sim/aiDriver.js';

/** The three AI pilots and where they sit on the starting grid ([s, x]). */
const RIVALS = [
  { name: 'NEON',   color: 0xff2bd6, accent: 0xffffff, skill: 1.0,   slot: [5, -4.5] },
  { name: 'VOLT',   color: 0x00d8ff, accent: 0xffe600, skill: 0.985, slot: [5, 4.5] },
  { name: 'CHROME', color: 0xffa000, accent: 0x222244, skill: 0.97,  slot: [2, 0] },
];

export const PLAYER_LOOK = { color: 0xb6ff00, accent: 0xff2bd6 };
export const PLAYER_GRID = [8, 0];

/** Create the AI ships (with meshes) and their drivers. */
export function spawnRivals(world, rng) {
  return RIVALS.map((r) => {
    const ship = new Ship(r.name, { color: r.color, skill: r.skill });
    ship.reset(r.slot[0], r.slot[1]);
    ship.mesh = world.makeShip(r.color, r.accent);
    return new AIDriver(ship, rng);
  });
}
