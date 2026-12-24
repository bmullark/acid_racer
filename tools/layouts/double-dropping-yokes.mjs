import fs from 'node:fs';
import { generateFromEvents } from '../lib/generateFromEvents.mjs';

/**
 * Double Dropping Yokes: the generated track, plus a portal just ahead of each of its two back-to-back drops
 * (2:12 and 2:35 in the song), so whoever hits one is warping as the drop lands. The ghost first, then the pill.
 */
const PORTALS = { 98: 'ghost', 113: 'tablet' };      // piece index -> item; each is the straight in a riser before a drop's booster

const read = (file) => JSON.parse(fs.readFileSync(new URL(`../../public/songs/double-dropping-yokes/${file}`, import.meta.url), 'utf8'));
const layout = generateFromEvents({ events: read('events.json'), totalBeats: read('song.json').beats });

for (const [index, items] of Object.entries(PORTALS)) {
  const piece = layout[index];
  if (piece?.type !== 'straight' || piece.zone !== 'hype') throw new Error(`double-dropping-yokes: piece ${index} is no longer a straight in a riser; the generator has changed, so move the ${items} portal`);
  piece.items = items;
}

export default layout;
