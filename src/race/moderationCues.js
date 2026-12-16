/**
 * "In moderation": the song says it, and any pint boost ends right there.
 * Cues are song beats; we detect crossing one between two frames (and song loops).
 */
export class ModerationCues {
  constructor() { this.beats = []; this.last = -1; }

  /** Load the song's `moderation` cues and rewind. */
  reset(song) {
    const cues = (song && song.cues) || [];
    this.beats = cues.filter((c) => c.kind === 'moderation').map((c) => c.beat).sort((a, b) => a - b);
    this.last = -1;
  }

  /** True on the frame the song crosses a moderation cue. */
  crossed(audio) {
    if (!this.beats.length || !audio.playing) return false;
    const beat = audio.songBeat();
    if (beat < this.last) this.last = beat - 0.01;           // the song looped
    const hit = this.beats.some((b) => b > this.last && b <= beat);
    this.last = beat;
    return hit;
  }
}
