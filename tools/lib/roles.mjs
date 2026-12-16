/**
 * Decide what each track *is* musically, so the game can give every instrument
 * its own look: kick, snare, hat, perc, bass, synth (melodic) and vocal.
 * Rules are by track name, then by drum-kit pitch, then by the median pitch of
 * melodic tracks. Anything the rules get wrong is fixed with `--role "Track name=role"`.
 */
export const ROLES = ['kick', 'snare', 'hat', 'perc', 'bass', 'synth', 'vocal'];

/** Ableton drum-rack pitch -> role (General MIDI layout). Unknown pitches count as perc. */
export function drumPitchRole(pitch) {
  if (pitch === 35 || pitch === 36) return 'kick';
  if (pitch === 38 || pitch === 39 || pitch === 40) return 'snare';
  if (pitch === 42 || pitch === 44 || pitch === 46) return 'hat';
  return 'perc';
}

const GM_DRUMS = new Set(Array.from({ length: 25 }, (_, i) => 35 + i));      // 35-59: the standard drum map
const near = (value, target, tolerance = 0.07) => Math.abs(value - target) < tolerance;

/**
 * Roles for the pads of a drum rack. Standard (General MIDI) pitches map directly; a rack with a custom
 * layout is read from how each pad is *played*: a pad hit on the backbeat (beats 2 and 4) is a snare, a busy
 * pad (about once a beat or more) is a hat, a sparse pad on the downbeat is a kick, the rest is percussion.
 * Wrong guess? `--role "Track name:pitch=role"` fixes one pad.
 * @returns {Map<number, string>}
 */
export function classifyDrumPads(onsets, trackName = '', overrides = {}) {
  const byPitch = new Map();
  for (const o of onsets) { if (!byPitch.has(o.pitch)) byPitch.set(o.pitch, []); byPitch.get(o.pitch).push(o.beat); }
  const span = Math.max(1, ...onsets.map((o) => o.beat));
  const roles = new Map();
  for (const [pitch, beats] of byPitch) {
    const forced = overrides[`${trackName}:${pitch}`] ?? Object.entries(overrides).find(([k]) => k.includes(':') && trackName.toLowerCase().includes(k.split(':')[0].toLowerCase()) && Number(k.split(':')[1]) === pitch)?.[1];
    if (forced) { roles.set(pitch, forced); continue; }
    if (GM_DRUMS.has(pitch)) { roles.set(pitch, drumPitchRole(pitch)); continue; }
    const density = beats.length / span;
    const share = (test) => beats.filter(test).length / beats.length;
    const backbeat = share((b) => near(((b % 2) + 2) % 2, 1));
    const downbeat = share((b) => near(((b % 1) + 1) % 1, 0) || near(((b % 1) + 1) % 1, 1));
    roles.set(pitch, backbeat > 0.6 && density < 1.4 ? 'snare' : density >= 0.9 ? 'hat' : downbeat > 0.6 && density < 1.4 ? 'kick' : 'perc');
  }
  return roles;
}

const NAME_RULES = [
  [/kick/i, 'kick'],
  [/snare|clap|rim/i, 'snare'],
  [/hat|shaker|tamb/i, 'hat'],
  [/crash|cymbal|ride|bodhran|perc|tom/i, 'perc'],
  [/vocal|yu-ming|chop|recording|voice|vox/i, 'vocal'],
];
export const BASS_BELOW = 48;           // median MIDI pitch under this is a bass

const median = (values) => { const s = [...values].sort((a, b) => a - b); return s[Math.floor(s.length / 2)] ?? 0; };

/** One role for a whole track, or 'drums' when per-pitch roles should be used. Null = ignore the track. */
export function trackRole(track, overrides = {}) {
  if (track.muted || !track.onsets.length) return null;
  const forced = Object.entries(overrides).find(([name]) => !name.includes(':') && track.name.toLowerCase().includes(name.toLowerCase()));
  if (forced) return forced[1];
  if (track.devices.includes('DrumGroupDevice')) return 'drums';
  for (const [pattern, role] of NAME_RULES) if (pattern.test(track.name)) return role;
  if (track.kind === 'audio') return null;
  const pitches = track.onsets.map((o) => o.pitch).filter((p) => p !== undefined);
  if (!pitches.length) return null;
  const mid = median(pitches);
  if (new Set(pitches).size === 1 && pitches[0] === 60) return 'perc';       // a single middle-C trigger: a sampled hit, not a note
  return mid < BASS_BELOW ? 'bass' : 'synth';
}

/** Group every audible track's onsets by role: { kick: [{beat, pitch?, velocity}], ... }. */
export function onsetsByRole(tracks, overrides = {}) {
  const byRole = Object.fromEntries(ROLES.map((r) => [r, []]));
  const used = [];
  for (const track of tracks) {
    const role = trackRole(track, overrides);
    if (!role) continue;
    used.push(`${track.name} -> ${role}`);
    const pads = role === 'drums' ? classifyDrumPads(track.onsets, track.name, overrides) : null;
    for (const o of track.onsets) {
      const r = pads ? pads.get(o.pitch) : role;
      if (byRole[r]) byRole[r].push(o);
    }
  }
  return { byRole, used };
}
