import { Ship } from '../sim/ship.js';
import { AIDriver } from '../sim/aiDriver.js';
import { CHARACTERS, CHARACTER_IDS } from '../sim/characters.js';

/** Where everyone sits on the starting grid ([s, x]): the player in front, rivals around. */
export const PLAYER_GRID = [8, 0];
const RIVAL_SLOTS = [[5, -3.4], [5, 3.4], [2, -1.7], [2, 1.7]];      // inside a boost pad's reach (PAD_HALF_WIDTH)

/** The player's ship for a character: stats, colours, mesh. */
export function spawnPlayer(world, characterId) {
  const c = CHARACTERS[characterId];
  const ship = new Ship(c.name, { isPlayer: true, color: c.color, character: characterId });
  ship.reset(...PLAYER_GRID);
  ship.mesh = world.makeShip(c.color, c.accent, c.look);
  return ship;
}

/** The AI field: every other character, with their own stats (a character's `ai` is how well they drive). */
export function spawnRivals(world, playerCharacter, rng) {
  return CHARACTER_IDS.filter((id) => id !== playerCharacter).map((id, i) => {
    const c = CHARACTERS[id];
    const ship = new Ship(c.name, { color: c.color, skill: c.ai, character: id });
    ship.reset(...RIVAL_SLOTS[i % RIVAL_SLOTS.length]);
    ship.mesh = world.makeShip(c.color, c.accent, c.look);
    return new AIDriver(ship, rng);
  });
}
