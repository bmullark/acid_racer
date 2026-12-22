import fs from 'node:fs';
import path from 'node:path';
import { Track } from '../../src/sim/track.js';
import { UNITS_PER_BEAT } from '../../src/sim/constants.js';

const FIT_BEATS = 8;          // a hand-built track may be this many beats shorter or longer than its song

/**
 * The hand-built track for a song (tools/layouts/<id>.mjs), or null when there is none or it no longer
 * fits the song at RACE_PACE (one built for an older bounce or the old cruise pace): then a track is generated.
 * It may end early, where the outro starts (the outro then plays over the results), but not before 60% of the song.
 */
export async function handLayout(root, id, songBeats) {
  const file = path.join(root, 'tools', 'layouts', id + '.mjs');
  if (!fs.existsSync(file)) return null;
  const layout = (await import(file)).default;
  const beats = new Track(layout).length / UNITS_PER_BEAT;
  if (beats >= songBeats * 0.6 && beats <= songBeats + FIT_BEATS) return layout;
  console.warn(`  ! tools/layouts/${id}.mjs lasts ${beats.toFixed(0)} beats but the song is ${songBeats.toFixed(0)}: generating a track instead`);
  return null;
}
