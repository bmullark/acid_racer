import fs from 'node:fs';
import zlib from 'node:zlib';

/**
 * Read the *tracks* of an Ableton Live set: for each, its name, whether it is
 * audible, the devices on it, and every note hit or clip start as an onset in
 * arrangement beats. This is what the game's rhythm layer is built from.
 *
 * Audio clips contribute one onset at their start. MIDI clips contribute their
 * notes, unrolled through the clip's loop so a 2-bar pattern looped over 32 bars
 * yields every repeat.
 */

const DEVICES = ['DrumGroupDevice', 'Operator', 'OriginalSimpler', 'MultiSampler', 'InstrumentGroupDevice', 'UltraAnalog', 'Wavetable', 'Analog', 'Drift', 'InstrumentVst3', 'PluginDevice'];
const num = (body, tag, fallback = 0) => {
  const v = new RegExp(`<${tag} Value="([-\\d.e]+)"`).exec(body)?.[1];
  return v === undefined ? fallback : Number(v);
};

/** Notes of one MidiClip body: [{ time, duration, velocity, pitch }] in clip content time. */
function clipNotes(body) {
  const notes = [];
  for (const key of body.matchAll(/<KeyTrack Id="\d+">([\s\S]*?)<MidiKey Value="(\d+)"/g)) {
    const pitch = Number(key[2]);
    for (const n of key[1].matchAll(/<MidiNoteEvent Time="([-\d.e]+)" Duration="([-\d.e]+)" Velocity="([-\d.e]+)"/g)) {
      notes.push({ time: Number(n[1]), duration: Number(n[2]), velocity: Number(n[3]), pitch });
    }
  }
  return notes;
}

/** Unroll a clip's notes onto the arrangement: absolute { beat, duration, velocity, pitch }. */
export function unrollMidiClip({ start, end, loopStart, loopEnd, startRelative, loopOn, notes }) {
  const out = [];
  const length = loopEnd - loopStart;
  if (length <= 0) return out;
  for (const n of notes) {
    if (n.time < loopStart - 1e-6 || n.time >= loopEnd - 1e-6) continue;
    let offset = n.time - loopStart - startRelative;                 // where the note falls after the clip's start
    if (offset < -1e-6) offset += length;
    for (let at = start + offset; at < end - 1e-6; at += length) {
      if (at >= start - 1e-6) out.push({ beat: at, duration: n.duration, velocity: n.velocity, pitch: n.pitch });
      if (!loopOn) break;
    }
  }
  return out;
}

/** @returns {{ name: string, kind: 'midi'|'audio', muted: boolean, devices: string[], onsets: {beat:number, pitch?:number, velocity:number, duration:number}[] }[]} */
export function readTracks(path) {
  const xml = zlib.gunzipSync(fs.readFileSync(path)).toString('utf8');
  const tracks = [];
  for (const m of xml.matchAll(/<(MidiTrack|AudioTrack) Id="\d+"[^>]*>([\s\S]*?)<\/\1>/g)) {
    const body = m[2];
    const name = /<EffectiveName Value="([^"]*)"/.exec(body)?.[1] ?? '';
    const muted = /<Speaker>\s*<LomId Value="\d+" \/>\s*<Manual Value="false"/.test(body);
    const devices = [...new Set(DEVICES.filter((d) => new RegExp(`<${d}[ >]`).test(body)))];
    const onsets = [];
    for (const c of body.matchAll(/<(AudioClip|MidiClip) Id="\d+"[^>]*>([\s\S]*?)<\/\1>/g)) {
      const clip = c[2];
      const start = num(clip, 'CurrentStart'), end = num(clip, 'CurrentEnd');
      if (c[1] === 'AudioClip') { onsets.push({ beat: start, velocity: 1, duration: Math.max(0, end - start) }); continue; }
      const notes = unrollMidiClip({
        start, end, notes: clipNotes(clip),
        loopStart: num(clip, 'LoopStart'), loopEnd: num(clip, 'LoopEnd', end - start),
        startRelative: num(clip, 'StartRelative'), loopOn: /<LoopOn Value="true"/.test(clip),
      });
      onsets.push(...notes);
    }
    onsets.sort((a, b) => a.beat - b.beat);
    tracks.push({ name, kind: m[1] === 'MidiTrack' ? 'midi' : 'audio', muted, devices, onsets });
  }
  return tracks;
}
