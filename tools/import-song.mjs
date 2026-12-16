#!/usr/bin/env node
// Import one of your own Ableton projects as an Acid Racer song.
//
//   node tools/import-song.mjs \
//     --als "~/Documents/tunes/John_B_Keane Project/Acid_1.als" \
//     --audio "~/Documents/tunes/ah sure another john b keane.mp3" \
//     --id john-b-keane --name "John B Keane" \
//     --cue drink=johnbkeandrink --cue moderation=johnbkeaninmoderation
//
// - reads tempo and every audio clip's position (in beats) out of the .als
// - each `--cue kind=clipName` turns every clip with that name into a cue { beat, kind }
// - copies the exported mix and the cue samples into public/songs/<id>/
// - generates a starter track layout that is exactly as long as the song
//
// public/songs/*/ audio is gitignored (your music, your call); song.json is committed-able.

import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import zlib from 'node:zlib';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = { cue: [] };
for (let i = 2; i < process.argv.length; i++) {
  const a = process.argv[i];
  if (!a.startsWith('--')) continue;
  const k = a.slice(2), v = process.argv[++i];
  if (k === 'cue') args.cue.push(v); else args[k] = v;
}
const expand = (p) => (p ? path.resolve(p.replace(/^~/, os.homedir())) : p);
if (!args.als || !args.audio || !args.id || !args.cue.length) {
  console.error('usage: import-song.mjs --als <set.als> --audio <mix.mp3|wav> --id <slug> [--name "Title"] --cue kind=clipName [--cue ...] [--samples-dir dir] [--bpm n]');
  process.exit(1);
}
const alsPath = expand(args.als), audioPath = expand(args.audio);
const xml = zlib.gunzipSync(fs.readFileSync(alsPath)).toString('utf8');

// ---- tempo
const tempo = Number(/<Tempo>[\s\S]*?<Manual Value="([\d.]+)"/.exec(xml)?.[1]);
const bpm = Number(args.bpm) || tempo;
if (!bpm) throw new Error('could not read tempo from the .als; pass --bpm');

// ---- clips (audio clips are never nested, so a block regex is safe)
const clips = [];
for (const m of xml.matchAll(/<(AudioClip|MidiClip) Id="\d+"[^>]*>([\s\S]*?)<\/\1>/g)) {
  const body = m[2];
  const num = (tag) => Number(new RegExp(`<${tag} Value="([-\\d.e]+)"`).exec(body)?.[1]);
  const name = /<Name Value="([^"]*)"/.exec(body)?.[1] ?? '';
  clips.push({ kind: m[1], name, start: num('CurrentStart'), end: num('CurrentEnd') });
}
console.log(`tempo ${bpm} BPM, ${clips.length} clips`);

// ---- cues
const cues = [];
const wanted = {};
for (const spec of args.cue) {
  const [kind, clipName] = spec.split('=');
  wanted[kind] = clipName;
  for (const c of clips) if (c.kind === 'AudioClip' && c.name.toLowerCase() === clipName.toLowerCase()) cues.push({ beat: Math.round(c.start * 1000) / 1000, kind });
}
cues.sort((a, b) => a.beat - b.beat);
for (const kind of Object.keys(wanted)) console.log(`  ${kind}: ${cues.filter((c) => c.kind === kind).length} cues`);
if (!cues.length) throw new Error('no clips matched your --cue names. Clip names seen: ' + [...new Set(clips.map((c) => c.name))].filter(Boolean).slice(0, 40).join(', '));

// ---- files
const outDir = path.join(ROOT, 'public', 'songs', args.id);
fs.mkdirSync(outDir, { recursive: true });
const audioFile = 'mix' + path.extname(audioPath).toLowerCase();
fs.copyFileSync(audioPath, path.join(outDir, audioFile));
const samplesDir = expand(args['samples-dir']) || path.resolve(path.dirname(alsPath), '..');
const samples = {};
for (const [kind, clipName] of Object.entries(wanted)) {
  const hit = ['.wav', '.mp3', '.aif', '.aiff', '.ogg', '.flac'].map((e) => path.join(samplesDir, clipName + e)).find((p) => fs.existsSync(p));
  if (!hit) { console.warn(`  ! sample for "${kind}" (${clipName}) not found in ${samplesDir} - pass --samples-dir`); continue; }
  const f = kind + path.extname(hit).toLowerCase();
  fs.copyFileSync(hit, path.join(outDir, f));
  samples[kind] = f;
}

// ---- song length in beats: from the exported mix itself (the arrangement can run past the bounce)
function audioSeconds(file) {
  for (const cmd of [['afinfo', [file], /estimated duration: ([\d.]+)/], ['ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file], /([\d.]+)/]]) {
    try { const r = spawnSync(cmd[0], cmd[1], { encoding: 'utf8' }); const m = cmd[2].exec(r.stdout || ''); if (m) return Number(m[1]); } catch (e) { /* try next */ }
  }
  return 0;
}
const secs = audioSeconds(audioPath);
const totalBeats = args.beats ? Number(args.beats) : secs ? (secs * bpm) / 60 : Math.max(...clips.filter((c) => c.kind === 'AudioClip').map((c) => c.end));
console.log(`song length: ${secs ? secs.toFixed(1) + 's' : 'unknown (using clips)'} = ${totalBeats.toFixed(1)} beats`);

// ---- layout generator -------------------------------------------------------
// Density of arrangement (clips alive per 8-beat bin) picks how spicy the track is.
const BIN = 8, bins = Math.ceil(totalBeats / BIN);
const density = new Float32Array(bins);
for (const c of clips) {
  if (c.end - c.start < 0.25) continue;                       // one-shot hits
  for (let b = Math.floor(c.start / BIN); b <= Math.floor((c.end - 1e-6) / BIN) && b < bins; b++) density[b]++;
}
const maxD = Math.max(...density) || 1;
const firstDrink = cues.find((c) => c.kind === 'drink')?.beat ?? Infinity;
const lastDrink = [...cues].reverse().find((c) => c.kind === 'drink')?.beat ?? -Infinity;

let seed = 1234567;
const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
const LEN = { straight: 40, short: 20, left45: 40, right45: 40, left90: 60, right90: 60, hillup: 40, hilldown: 40, jump: 80, booster: 40, wallride: 60, gauntlet: 40 };
const pick = (table) => {
  const tot = table.reduce((a, [, w]) => a + w, 0);
  let r = rnd() * tot;
  for (const [t, w] of table) if ((r -= w) <= 0) return t;
  return table[0][0];
};

const targetUnits = Math.round((totalBeats * 10) / 20) * 20;
const layout = [];
let units = 0, heading = 0, rise = 0, sinceJump = 99;
const push = (type, items) => { layout.push(items ? { type, zone: 'none', items } : { type, zone: 'none' }); units += LEN[type]; };
while (units < targetUnits) {
  const beat = units / 10;
  const d = density[Math.min(bins - 1, Math.floor(beat / BIN))] / maxD;
  const inPints = beat > firstDrink - 12 && beat < lastDrink + 6;
  const left = targetUnits - units;
  let table;
  if (d < 0.35) table = [['straight', 5], ['short', 2], ['left45', 2], ['right45', 2], ['hillup', 1], ['hilldown', 1]];
  else if (d < 0.7) table = [['straight', 4], ['left45', 2], ['right45', 2], ['left90', 1], ['right90', 1], ['wallride', 2], ['booster', 2], ['hillup', 1], ['hilldown', 1], ['jump', 1]];
  else table = [['straight', 2], ['left45', 2], ['right45', 2], ['left90', 2], ['right90', 2], ['wallride', 3], ['booster', 3], ['jump', 2], ['gauntlet', 1], ['hillup', 1], ['hilldown', 1]];
  if (inPints) table = table.filter(([t]) => t !== 'gauntlet');
  let t = pick(table);
  // keep the circuit from spiralling: bias turns back toward heading 0, rises toward 0
  if (/left|right/.test(t)) {
    const turn = (t.startsWith('left') ? 1 : -1) * (t.endsWith('90') ? 2 : 1);
    if (Math.abs(heading + turn) > 3 && rnd() < 0.85) t = t.replace(/^(left|right)/, turn > 0 ? 'right' : 'left');
  }
  if (t === 'hillup' && rise > 0) t = 'hilldown';
  if (t === 'hilldown' && rise < 0) t = 'hillup';
  if (t === 'jump' && (sinceJump < 6 || left < 200)) t = 'straight';
  if (LEN[t] > left) t = left >= 40 ? 'straight' : 'short';
  if (t === 'left45') heading += 1; else if (t === 'right45') heading -= 1;
  else if (t === 'left90') heading += 2; else if (t === 'right90') heading -= 2;
  if (t === 'hillup') rise++; else if (t === 'hilldown') rise--;
  sinceJump = t === 'jump' ? 0 : sinceJump + 1;
  push(t, t === 'straight' && rnd() < (inPints ? 0.12 : 0.2) ? 'orbs' : null);
}
console.log(`layout: ${layout.length} pieces, ${units / 10} beats (song ${totalBeats.toFixed(1)} beats)`);

// a hand-built layout (tools/layouts/<id>.mjs, default export = piece list) beats the generated one
const handmade = path.join(ROOT, 'tools', 'layouts', args.id + '.mjs');
if (fs.existsSync(handmade)) {
  const custom = (await import(handmade)).default;
  layout.length = 0; layout.push(...custom);
  console.log(`using hand-built layout tools/layouts/${args.id}.mjs (${layout.length} pieces)`);
}

const song = {
  id: args.id,
  name: args.name || args.id,
  audio: audioFile,
  bpm, offset: 0,
  beats: totalBeats,
  samples,
  cues,
  layout,
};
fs.writeFileSync(path.join(outDir, 'song.json'), JSON.stringify(song, null, 1));

// ---- index
const idxPath = path.join(ROOT, 'public', 'songs', 'index.json');
let idx = [];
try { idx = JSON.parse(fs.readFileSync(idxPath, 'utf8')); } catch (e) { /* new */ }
idx = idx.filter((e) => e.id !== args.id).concat({ id: args.id, name: song.name });
fs.writeFileSync(idxPath, JSON.stringify(idx, null, 1));
console.log('wrote', path.relative(ROOT, outDir));
