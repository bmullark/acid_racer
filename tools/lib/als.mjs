import fs from 'node:fs';
import zlib from 'node:zlib';

/**
 * Read an Ableton Live set (.als is gzipped XML): its tempo and every clip's
 * position in beats. Audio and MIDI clips are never nested, so a block regex is safe.
 * @returns {{ tempo: number, clips: {kind: 'AudioClip'|'MidiClip', name: string, start: number, end: number}[] }}
 */
export function readLiveSet(path) {
  const xml = zlib.gunzipSync(fs.readFileSync(path)).toString('utf8');
  const tempo = Number(/<Tempo>[\s\S]*?<Manual Value="([\d.]+)"/.exec(xml)?.[1]);
  const clips = [];
  for (const m of xml.matchAll(/<(AudioClip|MidiClip) Id="\d+"[^>]*>([\s\S]*?)<\/\1>/g)) {
    const body = m[2];
    const num = (tag) => Number(new RegExp(`<${tag} Value="([-\\d.e]+)"`).exec(body)?.[1]);
    clips.push({ kind: m[1], name: /<Name Value="([^"]*)"/.exec(body)?.[1] ?? '', start: num('CurrentStart'), end: num('CurrentEnd') });
  }
  return { tempo, clips };
}

/** Every audio clip named `clipName` becomes a cue { beat, kind }. */
export function cuesFromClips(clips, kind, clipName) {
  return clips
    .filter((c) => c.kind === 'AudioClip' && c.name.toLowerCase() === clipName.toLowerCase())
    .map((c) => ({ beat: Math.round(c.start * 1000) / 1000, kind }));
}
