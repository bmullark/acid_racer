#!/usr/bin/env node
/**
 * Find where the menu radio may tune in to each song, from its waveform (tools/lib/entryPoints.mjs):
 *
 *   npm run radio-entries                 all songs
 *   npm run radio-entries -- mumbro-top   just these
 *
 * Reads public/songs/<id>/<audio> and writes `radio` (seconds) into song.json; nothing else changes.
 * import-song does this too; run this after replacing a mix by hand or changing the picker.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { radioEntryPoints } from './lib/entryPoints.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SONGS = path.join(ROOT, 'public', 'songs');
const wanted = process.argv.slice(2);
const ids = wanted.length ? wanted : JSON.parse(fs.readFileSync(path.join(SONGS, 'index.json'), 'utf8')).map((s) => s.id);
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

for (const id of ids) {
  const file = path.join(SONGS, id, 'song.json');
  const song = JSON.parse(fs.readFileSync(file, 'utf8'));
  const audio = path.join(SONGS, id, song.audio);
  if (!fs.existsSync(audio)) { console.warn(`${id}: no ${song.audio}, skipped`); continue; }
  song.radio = radioEntryPoints(audio, { bpm: song.bpm, offset: song.offset });
  fs.writeFileSync(file, JSON.stringify(song, null, 1));
  console.log(`${id}: ${song.radio.map(clock).join('  ') || 'none found'}`);
}
