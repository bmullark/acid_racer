import { test } from 'node:test';
import assert from 'node:assert/strict';
import { unrollMidiClip } from '../tools/lib/tracks.mjs';
import { trackRole, classifyDrumPads, onsetsByRole } from '../tools/lib/roles.mjs';
import { packEvents, TICK, borrowEvents } from '../tools/lib/events.mjs';
import { findSections } from '../tools/lib/sections.mjs';
import { generateFromEvents, closestApproach, LEN } from '../tools/lib/generateFromEvents.mjs';
import { Track } from '../src/sim/track.js';
import { RACE_PACE } from '../src/sim/constants.js';

const note = (time, pitch = 60) => ({ time, duration: 0.25, velocity: 100, pitch });
const range = (n, step, from = 0) => Array.from({ length: n }, (_, i) => from + i * step);

// ---------------------------------------------------------------- reading Ableton clips
test('a looped MIDI clip repeats its notes across the clip length', () => {
  const beats = unrollMidiClip({ start: 8, end: 24, loopStart: 0, loopEnd: 4, startRelative: 0, loopOn: true, notes: [note(0), note(2)] }).map((n) => n.beat).sort((a, b) => a - b);
  assert.deepEqual(beats, [8, 10, 12, 14, 16, 18, 20, 22]);
});

test('an unlooped clip plays its notes once; notes outside the loop region are ignored', () => {
  const out = unrollMidiClip({ start: 4, end: 20, loopStart: 0, loopEnd: 4, startRelative: 0, loopOn: false, notes: [note(1), note(9)] });
  assert.deepEqual(out.map((n) => n.beat), [5]);
});

test('a clip that starts part-way into its loop wraps the notes before the start point', () => {
  const out = unrollMidiClip({ start: 0, end: 4, loopStart: 0, loopEnd: 4, startRelative: 1, loopOn: true, notes: [note(0), note(2)] }).map((n) => n.beat).sort((a, b) => a - b);
  assert.deepEqual(out, [1, 3]);
});

// ---------------------------------------------------------------- roles
const track = (name, over = {}) => ({ name, kind: 'midi', muted: false, devices: [], onsets: [{ beat: 0, pitch: 60, velocity: 1, duration: 1 }], ...over });

test('tracks get a role from their name, then from their pitch', () => {
  assert.equal(trackRole(track('1-Kick Sub 909 Long', { kind: 'audio' })), 'kick');
  assert.equal(trackRole(track('Snare 70s Vinyl', { kind: 'audio' })), 'snare');
  assert.equal(trackRole(track('Hihat Closed Chirp Hat', { kind: 'audio' })), 'hat');
  assert.equal(trackRole(track('bodhran_drum_1', { kind: 'audio' })), 'perc');
  assert.equal(trackRole(track('9-Operator', { onsets: [35, 38, 31].map((pitch) => ({ beat: 0, pitch })) })), 'bass');
  assert.equal(trackRole(track('Lushly Cans', { onsets: [74, 78, 81].map((pitch) => ({ beat: 0, pitch })) })), 'synth');
  assert.equal(trackRole(track('Anything', { muted: true })), null, 'muted tracks are ignored');
  assert.equal(trackRole(track('mystery', { kind: 'audio' })), null);
  assert.equal(trackRole(track('mystery', { kind: 'audio' }), { mystery: 'bass' }), 'bass', 'an override wins');
});

test('a drum rack with standard pitches maps directly; a custom one is read from how it is played', () => {
  const gm = [36, 38, 42, 46].map((pitch, i) => ({ beat: i, pitch }));
  assert.deepEqual([...classifyDrumPads(gm).values()], ['kick', 'snare', 'hat', 'hat']);
  const custom = [
    ...range(64, 1).map((beat) => ({ beat: beat + 0.5, pitch: 13 })),         // busy off-beats -> hat
    ...range(32, 2, 1).map((beat) => ({ beat, pitch: 14 })),                  // backbeat -> snare
  ];
  const roles = classifyDrumPads(custom);
  assert.equal(roles.get(13), 'hat');
  assert.equal(roles.get(14), 'snare');
  assert.equal(classifyDrumPads(custom, 'Kit', { 'Kit:13': 'perc' }).get(13), 'perc', 'a per-pad override wins');
});

test('onsetsByRole groups audible tracks and skips the rest', () => {
  const { byRole, used } = onsetsByRole([track('Kick', { kind: 'audio' }), track('Silent', { muted: true }), track('Bass', { onsets: [{ beat: 1, pitch: 36 }] })]);
  assert.equal(byRole.kick.length, 1);
  assert.equal(byRole.bass.length, 1);
  assert.equal(used.length, 2);
});

// ---------------------------------------------------------------- packing
test('events are packed to 16th-note ticks, deduplicated, keeping the top note of a chord', () => {
  const packed = packEvents({ kick: [{ beat: 0 }, { beat: 0.02 }, { beat: 1 }], synth: [{ beat: 2, pitch: 60 }, { beat: 2, pitch: 67 }], bass: [], snare: [], hat: [], perc: [], vocal: [{ beat: 99 }] }, 50);
  assert.equal(packed.tick, TICK);
  assert.deepEqual(packed.kick, [0, 4]);
  assert.deepEqual(packed.synth, [[8, 67]]);
  assert.deepEqual(packed.vocal, [], 'events past the end of the song are dropped');
});

// ---------------------------------------------------------------- structure and layout
/** A song: 32 beats of everything, 16 of breakdown (only synth), 48 beats of everything, 16 beats of outro (kick fades). */
function song() {
  const on = (from, to, step) => range(Math.round((to - from) / step), step / TICK, from / TICK);
  const full = (a, b) => ({ kick: on(a, b, 1), snare: on(a + 1, b, 2), hat: on(a, b, 0.5), perc: on(a, b, 1), bass: on(a, b, 1).map((t) => [t, 40]) });
  const parts = [full(0, 32), full(48, 96)];
  const ev = { tick: TICK, kick: [], snare: [], hat: [], perc: [], bass: [], synth: on(0, 96, 0.5).map((t) => [t, 70]), vocal: [] };
  for (const p of parts) for (const k of Object.keys(p)) ev[k].push(...p[k]);
  return ev;
}

test('a breakdown is found where the instruments drop out, and the drop where they return', () => {
  const S = findSections(song(), 112);
  assert.deepEqual(S.breaks.map((b) => [b.start, b.end]), [[32, 48]]);
  assert.ok(S.drops.includes(48));
  assert.deepEqual(S.builds.find((b) => b.end === 48), { start: 40, end: 48 });
  assert.equal(S.outroStart, 96);
});

test('a generated track ends where the outro starts, uses real pieces and never crosses itself', () => {
  const ev = song();
  const layout = generateFromEvents({ events: ev, totalBeats: 112 });
  assert.ok(Math.abs(layout.reduce((a, p) => a + LEN[p.type], 0) - 96 * RACE_PACE) <= 2, 'the song is raced at RACE_PACE and the outro (beat 96 on) plays over the results, so the track has 96 x RACE_PACE cruise beats');
  assert.ok(layout.every((p) => LEN[p.type]));
  assert.ok(closestApproach(layout) > 45);
  assert.ok(new Track(layout).length > 0);
});

test('the generated track follows the arrangement: a special zone in the breakdown (tunnel, echo or wormhole), a riser or launch before the drop, a boost or jump on it', () => {
  const layout = generateFromEvents({ events: song(), totalBeats: 112 });
  let beat = 0;
  const at = layout.map((p) => { const row = { ...p, start: beat / RACE_PACE }; beat += LEN[p.type]; return row; });   // start in song beats
  const BAR_SLACK = 4 / RACE_PACE;                     // the paced arrangement snaps to the track's own bars
  assert.ok(at.some((p) => p.start >= 32 - BAR_SLACK && p.start < 48 && ['tunnel', 'echo', 'worm'].includes(p.zone)), 'a zone in the break');
  assert.ok(at.some((p) => p.start >= 40 - BAR_SLACK && p.start < 48 && (p.zone === 'hype' || ['leap', 'jump'].includes(p.type))), 'a riser (or a launch) before the drop');
  assert.ok(at.some((p) => p.start >= 44 - BAR_SLACK && p.start <= 48 + BAR_SLACK && ['booster', 'jump'].includes(p.type)), 'booster or jump on the drop');
});

test('a song with no Ableton set borrows another song\'s events: cut to length, looped by whole phrases when short', () => {
  const source = { tick: 0.25, kick: [0, 4, 8], snare: [], hat: [], perc: [], bass: [[0, 40], [16, 43]], synth: [], vocal: [] };
  const cut = borrowEvents(source, 1);                          // one beat long: only what starts in it
  assert.deepEqual(cut.kick, [0]);
  assert.deepEqual(cut.bass, [[0, 40]]);
  const looped = borrowEvents(source, 130);                     // the source is under a 64-beat phrase, so it repeats every 64 beats
  assert.deepEqual(looped.kick, [0, 4, 8, 256, 260, 264, 512, 516]);       // ticks; 130 beats = 520 ticks, the end
  assert.deepEqual(looped.bass.map((b) => b[0]), [0, 16, 256, 272, 512]);
  assert.equal(looped.tick, 0.25);
});

test('hat-led drops get hairpins (two sharps the same way, a straight between) and the track still never crosses itself', () => {
  const on = (from, to, step) => range(Math.round((to - from) / step), step / TICK, from / TICK);
  const ev = { tick: TICK, kick: on(0, 320, 1), snare: on(1, 320, 2), hat: on(0, 320, 0.25), perc: [], bass: [], synth: [], vocal: [] };
  const layout = generateFromEvents({ events: ev, totalBeats: 336 });
  const types = layout.map((p) => p.type);
  const hairpins = types.filter((t, i) => t.startsWith('sharp') && types[i + 1] === 'straight' && types[i + 2] === t).length;
  assert.ok(hairpins >= 2, `hairpins: ${hairpins}`);
  assert.ok(closestApproach(layout) > 45);
});
