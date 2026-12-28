#!/usr/bin/env node
/**
 * Rebuild the track of every library song from its stored instrument events, without the Ableton projects:
 *
 *   npm run regenerate-layouts            all songs
 *   npm run regenerate-layouts -- well-below-remix   just these
 *
 * Reads public/songs/<id>/events.json and rewrites the `layout` and `finishBeat` of song.json (cues, tempo and everything else stay).
 * Songs with a hand-built tools/layouts/<id>.mjs take that file's layout instead of a generated one.
 * Use it after changing tools/lib/generateFromEvents.mjs, sections.mjs or songItems.mjs (the portals and pints).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { generateFromEvents, closestApproach } from './lib/generateFromEvents.mjs';
import { handLayout } from './lib/handLayout.mjs';
import { placeSongItems } from './lib/songItems.mjs';
import { ITEMS } from '../src/sim/pieces.js';
import { Track } from '../src/sim/track.js';
import { unitsToBeats } from '../src/sim/tempo.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SONGS = path.join(ROOT, 'public', 'songs');
const wanted = process.argv.slice(2);
const ids = (wanted.length ? wanted : JSON.parse(fs.readFileSync(path.join(SONGS, 'index.json'), 'utf8')).map((s) => s.id));

for (const id of ids) {
  const file = path.join(SONGS, id, 'song.json');
  const song = JSON.parse(fs.readFileSync(file, 'utf8'));
  const events = JSON.parse(fs.readFileSync(path.join(SONGS, id, song.events || 'events.json'), 'utf8'));
  const road = (await handLayout(ROOT, id, song.beats)) ?? generateFromEvents({ events, totalBeats: song.beats });
  const layout = placeSongItems(id, road, song.cues);
  song.layout = layout;
  song.finishBeat = +unitsToBeats(new Track(layout).length).toFixed(2);          // where the race ends in the song: the builder fills to here
  fs.writeFileSync(file, JSON.stringify(song, null, 1));
  const count = (t) => layout.filter((p) => p.type === t).length;
  console.log(`${id}: ${layout.length} pieces, finish at beat ${song.finishBeat.toFixed(0)} of ${song.beats.toFixed(0)}, closest approach ${closestApproach(layout).toFixed(0)}, sharp ${count('sharpL') + count('sharpR')}, leaps ${count('leap')}, jumps ${count('jump')}, worm ${layout.filter((p) => p.zone === 'worm').length}, portals ${layout.filter((p) => ITEMS[p.items]?.portal).length}, pints ${layout.filter((p) => p.items === 'pint').length}`);
}
