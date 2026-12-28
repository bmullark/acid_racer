import { Track } from '../sim/track.js';
import { DEFAULT_THEME } from '../gfx/themes.js';
import { DEFAULT_WEAPON } from '../sim/weapons.js';
import { encodeRace, decodeRace } from '../share/trackCodec.js';

/**
 * Everything a race needs to know about the track it is run on, independent of the builder:
 * the pieces, the song's cues and instrument events, the world's look and the weapon.
 * A race is started from a Course, so the menu can race a library track without touching
 * the track you are building.
 */
export class Course {
  constructor({ id, name, songId = null, pieces, cues = [], events = null, theme = DEFAULT_THEME, weapon = DEFAULT_WEAPON, beats = 0, bpm = 0 }) {
    Object.assign(this, { id, name, songId, pieces, cues, events, theme, weapon, beats, bpm });
  }

  track() { return new Track(this.pieces, { cues: this.cues }); }
}

/** The track currently in the builder. */
export function courseFromProject(project) {
  return new Course({
    id: 'builder', name: project.name || 'YOUR TRACK', songId: project.songId, pieces: project.pieces.map((p) => ({ ...p })),
    cues: project.cues, events: project.events, theme: project.theme, weapon: project.weapon,
  });
}

/** What a library song's racetrack is called: a surf spot (`track` in index.json). `name` is the song's own, for the radio and credits. */
export const trackName = (entry) => entry.track || entry.name;

/** A library song: its song.json (layout, cues, theme) and its events.json. */
export function courseFromSong(entry, meta, events) {
  return new Course({
    id: entry.id, name: trackName(entry).toUpperCase(), songId: entry.id,
    pieces: meta.layout.map((p) => ({ zone: 'none', items: 'none', ...(typeof p === 'string' ? { type: p } : p) })),
    cues: meta.cues || [], events, theme: meta.theme ? { preset: meta.theme.preset, custom: meta.theme.custom || {} } : DEFAULT_THEME,
    weapon: meta.weapon || DEFAULT_WEAPON, beats: meta.beats, bpm: meta.bpm,
  });
}

/** The share code (share/trackCodec.js) of a course, for sending a builder track to a friend. */
export function courseShareCode(course) {
  return encodeRace({ name: course.name, songId: course.songId, theme: course.theme, weapon: course.weapon, pieces: course.pieces });
}

/** A course from a share code. The song is not loaded here; the demo plays unless the song is in the library. */
export function courseFromShareCode(code) {
  const race = decodeRace(code);
  return new Course({ id: 'builder', name: race.name, songId: race.songId, pieces: race.pieces, theme: race.theme, weapon: race.weapon });
}
