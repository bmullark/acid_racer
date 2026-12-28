#!/usr/bin/env node
/**
 * Import one of your own Ableton projects as an Acid Racer song.
 *
 *   npm run import-song -- \
 *     --als "~/Documents/tunes/John_B_Keane Project/Acid_1.als" \
 *     --audio "~/Documents/tunes/ah sure another john b keane.mp3" \
 *     --id john-b-keane --name "John B Keane" \
 *     --cue drink=johnbkeandrink --cue moderation=johnbkeaninmoderation
 *
 * - reads tempo and every clip's position (in beats) from the .als
 * - each `--cue kind=clipName` turns every audio clip with that name into a cue { beat, kind }
 * - copies the exported mix and the cue samples into public/songs/<id>/
 * - reads every instrument track (kick, snare, hats, bass, synths ...) into public/songs/<id>/events.json,
 *   which the race turns into road texture, passing objects and tap-along pickups
 * - the mix can be a release edit exported from part of the arrangement: --set-bounce <whole-set bounce from bar 1>
 *   finds where it starts by matching the audio (or --start-beat n), and what lies outside it is left out of the game
 * - measures how late the mp3 starts the beat grid (encoder padding) and any tempo drift, stores `offset` and a
 *   corrected `bpm` (--keep-bpm to leave the tempo alone, --offset to force a value)
 * - --boost-sample file [--boost-start s --boost-len s]: slices the race's boost sound from one of your samples
 * - finds where the menu radio may tune in (the drops, from the waveform) and stores them as `radio`
 * - --theme preset: the world's look for this song in the menu and race (see src/gfx/themes.js)
 * - --fit-drums: where the set and the mix disagree about when the kick and bass play (automation, a later edit), the
 *   mix wins: they are dropped from bars with no low end and a kick is added to loud bars without one
 * - --role "Track name=kick|snare|hat|perc|bass|synth|vocal" fixes a track the rules misread (repeatable)
 * - no Ableton set? --events-from <library id> --bpm n imports the audio on its own and borrows that song's instrument
 *   events for the orbs and the road's texture (the beat grid is found from the mix, assuming a kick on every beat)
 * - uses tools/layouts/<id>.mjs as the track if it exists and fits; otherwise builds one from the events (or, with no
 *   events, from clip density)
 *
 * The audio files under public/songs are gitignored (your music, your call); song.json can be committed.
 * Full guide: docs/guides/adding-a-song.md
 */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { readLiveSet, cuesFromClips } from './lib/als.mjs';
import { audioSeconds } from './lib/audioFile.mjs';
import { generateLayout } from './lib/generateLayout.mjs';
import { readTracks } from './lib/tracks.mjs';
import { Track } from '../src/sim/track.js';
import { unitsToBeats } from '../src/sim/tempo.js';
import { onsetsByRole } from './lib/roles.mjs';
import { packEvents, borrowEvents } from './lib/events.mjs';
import { generateFromEvents } from './lib/generateFromEvents.mjs';
import { measureTiming, startBeatFromBounce } from './lib/align.mjs';
import { radioEntryPoints } from './lib/entryPoints.mjs';
import { exportBoostSample } from './lib/sample.mjs';
import { upsertIndexEntry } from './lib/songIndex.mjs';
import { handLayout } from './lib/handLayout.mjs';
import { placeSongItems } from './lib/songItems.mjs';
import { barLoudness } from './lib/entryPoints.mjs';
import { loudBars, fitDrumsToMix } from './lib/fitToMix.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const USAGE = 'usage: import-song.mjs --als <set.als> --audio <mix.mp3|wav> --id <slug> [--name "Title"] [--cue kind=clipName ...] [--role "track=role" ...] [--boost-sample file] [--samples-dir dir] [--bpm n] [--beats n] [--offset s] [--set-bounce full.mp3 | --start-beat n] [--keep-bpm] [--fit-drums] [--theme acid|ice|inferno|toxic|mono]\n   or: import-song.mjs --audio <mix.mp3> --events-from <library id> --bpm n --id <slug> [...] (no Ableton set)';
const AUDIO_EXTENSIONS = ['.wav', '.mp3', '.aif', '.aiff', '.ogg', '.flac'];

function parseArgs(argv) {
  const args = { cue: [], role: [] };
  for (let i = 2; i < argv.length; i++) {
    if (!argv[i].startsWith('--')) continue;
    const key = argv[i].slice(2), value = argv[i + 1] === undefined || argv[i + 1].startsWith('--') ? true : argv[++i];
    if (key === 'cue') args.cue.push(value); else if (key === 'role') args.role.push(value); else args[key] = value;
  }
  const source = args.als || (args['events-from'] && args.bpm);
  if (!source || !args.audio || !args.id) { console.error(USAGE); process.exit(1); }
  return args;
}

const expand = (p) => (p ? path.resolve(p.replace(/^~/, os.homedir())) : p);

/** Copy each cue's sample (found next to the project, by clip name) into the song folder. */
function copySamples(wanted, samplesDir, outDir) {
  const samples = {};
  for (const [kind, clipName] of Object.entries(wanted)) {
    const source = AUDIO_EXTENSIONS.map((e) => path.join(samplesDir, clipName + e)).find((p) => fs.existsSync(p));
    if (!source) { console.warn(`  ! sample for "${kind}" (${clipName}) not found in ${samplesDir} - pass --samples-dir`); continue; }
    const file = kind + path.extname(source).toLowerCase();
    fs.copyFileSync(source, path.join(outDir, file));
    samples[kind] = file;
  }
  return samples;
}

/** Add (or replace) this song in public/songs/index.json. */
function updateIndex(id, name, extra = {}) {
  const file = path.join(ROOT, 'public', 'songs', 'index.json');
  let index = [];
  try { index = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { /* first song */ }
  fs.writeFileSync(file, JSON.stringify(upsertIndexEntry(index, { id, name, ...extra }), null, 1));
}

const args = parseArgs(process.argv);
const alsPath = expand(args.als), audioPath = expand(args.audio);
const { tempo, clips } = alsPath ? readLiveSet(alsPath) : { tempo: 0, clips: [] };
const bpm = Number(args.bpm) || tempo;
if (!bpm) throw new Error('could not read tempo from the .als; pass --bpm');
console.log(`tempo ${bpm} BPM, ${clips.length} clips`);

const wanted = Object.fromEntries(args.cue.map((spec) => spec.split('=')));
const allCues = Object.entries(wanted).flatMap(([kind, clipName]) => cuesFromClips(clips, kind, clipName)).sort((a, b) => a.beat - b.beat);
if (args.cue.length && !allCues.length) throw new Error('no clips matched your --cue names. Clip names seen: ' + [...new Set(clips.map((c) => c.name))].filter(Boolean).slice(0, 40).join(', '));

const outDir = path.join(ROOT, 'public', 'songs', args.id);
fs.mkdirSync(outDir, { recursive: true });
const audioFile = 'mix' + path.extname(audioPath).toLowerCase();
fs.copyFileSync(audioPath, path.join(outDir, audioFile));
const samples = alsPath ? copySamples(wanted, expand(args['samples-dir']) || path.resolve(path.dirname(alsPath), '..'), outDir) : {};

// the arrangement can run past the bounce, so measure the exported mix itself
const seconds = audioSeconds(audioPath);
const totalBeats = args.beats ? Number(args.beats) : seconds ? (seconds * bpm) / 60 : Math.max(...clips.filter((c) => c.kind === 'AudioClip').map((c) => c.end));
console.log(`song length: ${seconds ? seconds.toFixed(1) + 's' : 'unknown (using clips)'} = ${totalBeats.toFixed(1)} beats`);

// ---- the instruments: what plays when, per role
const overrides = Object.fromEntries(args.role.map((spec) => spec.split('=')));
const roles = alsPath ? onsetsByRole(readTracks(alsPath), overrides) : { byRole: {}, used: [`(none: events borrowed from ${args['events-from']})`] };
const { used } = roles;

// ---- where the mix starts in the arrangement: 0 for a bounce of the whole set, later for a release edit
const start = args['set-bounce'] ? startBeatFromBounce(audioPath, expand(args['set-bounce']), bpm) : { startBeat: Number(args['start-beat']) || 0 };
const startBeat = start.startBeat;
if (startBeat || start.score !== undefined) console.log(`the mix starts at beat ${startBeat} (bar ${startBeat / 4 + 1}) of the set${start.score !== undefined ? `, audio match ${start.score.toFixed(2)}` : ''}`);
if (start.score < 0.8) console.warn('  ! the mix barely matches the set bounce: is it a bounce of this set from bar 1? (pass --start-beat to force)');
const shift = (beat) => beat - startBeat;
const byRole = Object.fromEntries(Object.entries(roles.byRole).map(([role, onsets]) => [role, onsets.map((o) => ({ ...o, beat: shift(o.beat) })).filter((o) => o.beat >= 0)]));
const cues = allCues.map((c) => ({ ...c, beat: shift(c.beat) })).filter((c) => c.beat >= 0 && c.beat < totalBeats);
for (const kind of Object.keys(wanted)) console.log(`  ${kind}: ${cues.filter((c) => c.kind === kind).length} cues`);
const songClips = clips.map((c) => ({ ...c, start: shift(c.start), end: shift(c.end) })).filter((c) => c.end > 0);

// raw kick beats, not the packed ticks (those are quantised to 16ths)
const gridKicks = alsPath ? byRole.kick.map((o) => o.beat) : Array.from({ length: Math.floor(totalBeats) }, (_, i) => i);   // no set: four to the floor
const timing = args.offset !== undefined ? { offset: Number(args.offset), bpm, confidence: NaN } : measureTiming(audioPath, gridKicks, bpm);
const offset = timing.offset;
const songBpm = args['keep-bpm'] ? bpm : timing.bpm;
console.log(`beat grid: starts ${offset}s in, tempo ${songBpm} (set says ${bpm}), lock confidence ${Number.isNaN(timing.confidence) ? 'n/a' : timing.confidence.toFixed(1)}`);
if (timing.confidence < 1.5) console.warn('  ! the kicks barely line up with this mix: is it the right bounce for this .als? (pass --offset to force)');
/** --fit-drums: the set's kick and bass follow the mix's low end where they disagree (see lib/fitToMix.mjs). */
function fitDrums(onsets) {
  const loudness = barLoudness(audioPath, { bpm: songBpm, offset });
  if (!loudness) { console.warn('  ! --fit-drums: could not read the mix, drums left as the set has them'); return onsets; }
  const fit = fitDrumsToMix(onsets, loudBars(loudness.low));
  const bars = (list) => list.map(([from, to]) => `${from + 1}-${to}`).join(', ') || 'none';
  console.log(`fitted the drums to the mix: kick and bass silenced in bars ${bars(fit.silenced)}; kick added in bars ${bars(fit.filled)}`);
  return fit.byRole;
}
const songBeats = seconds ? (seconds * songBpm) / 60 : totalBeats;          // the corrected tempo changes the length slightly
const borrowed = args['events-from'] && !alsPath ? JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'songs', args['events-from'], 'events.json'), 'utf8')) : null;
const events = borrowed ? borrowEvents(borrowed, songBeats) : packEvents(args['fit-drums'] ? fitDrums(byRole) : byRole, songBeats);
console.log('instrument tracks:\n  ' + used.join('\n  '));
console.log('  events: ' + Object.entries(events).filter(([k]) => k !== 'tick').map(([k, v]) => `${k} ${v.length}`).join(', '));
fs.writeFileSync(path.join(outDir, 'events.json'), JSON.stringify(events));

if (args['boost-sample']) {
  const ok = exportBoostSample(expand(args['boost-sample']), path.join(outDir, 'boost.wav'), { start: args['boost-start'] === 'auto' ? 'auto' : Number(args['boost-start']) || 0, len: Number(args['boost-len']) || 1.5 });
  if (ok) samples.boost = 'boost.wav';
}

let layout = await handLayout(ROOT, args.id, songBeats);
if (layout) {
  console.log(`using hand-built layout tools/layouts/${args.id}.mjs (${layout.length} pieces)`);
  if (startBeat) console.warn(`  ! that layout was built for the whole set; this mix starts ${startBeat} beats in, so check it still lines up`);
} else if (events.kick.length + events.snare.length + events.hat.length + events.perc.length > 50) {
  layout = generateFromEvents({ events, totalBeats: songBeats });
  console.log(`built a track from the instrument events: ${layout.length} pieces`);
} else {
  layout = generateLayout({ clips: songClips, cues, totalBeats });
  console.log(`generated layout from clip density: ${layout.length} pieces`);
}
layout = placeSongItems(args.id, layout, cues);

const radio = radioEntryPoints(audioPath, { bpm: songBpm, offset });
console.log(`radio entry points: ${radio.map((s) => s.toFixed(1) + 's').join(', ') || 'none'}`);

const name = args.name || args.id;
fs.writeFileSync(path.join(outDir, 'song.json'), JSON.stringify({ id: args.id, name, audio: audioFile, bpm: songBpm, offset, beats: songBeats, ...(startBeat ? { setStartBeat: startBeat } : {}), ...(borrowed ? { eventsFrom: args['events-from'] } : {}), samples, events: 'events.json', ...(args.theme ? { theme: { preset: args.theme } } : {}), cues, radio, finishBeat: +unitsToBeats(new Track(layout).length).toFixed(2), layout }, null, 1));
updateIndex(args.id, name, { bpm: songBpm, beats: Math.round(songBeats), ...(args.theme ? { theme: args.theme } : {}) });      // what the menu shows on a track card
console.log('wrote', path.relative(ROOT, outDir));
