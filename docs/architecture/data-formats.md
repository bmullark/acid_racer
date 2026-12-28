# Data formats

What gets saved, sent and shared, and the shape it's in.

## Project (autosaved and exported)

Autosaved to `localStorage` under `acid_racer.project.v1`; **EXPORT** downloads the same JSON as `<name>.acidtrack.json`.

```json
{
  "app": "acid_racer", "v": 1,
  "name": "JOHN B KEANE",
  "bpmOverride": null,
  "songName": "the legend",
  "songId": "john-b-keane",
  "theme": { "preset": "inferno", "custom": { "sky": "#102030" } },
  "weapon": { "id": "exhaust", "cost": 3 },
  "pieces": [
    { "type": "straight", "zone": "none", "items": "orbs" },
    { "type": "jump", "zone": "none" }
  ]
}
```

| Field | Notes |
|---|---|
| `pieces[].type` | A key of `PIECES` in `src/sim/pieces.js` |
| `pieces[].zone` | A key of `ZONES` in `src/sim/zones.js` (`none`, `tunnel`, `echo`, `worm`, `hype`) |
| `pieces[].items` | `none`, `orbs`, `ghost`, `tablet`, `pint` or `cherry` (`ITEMS` in `pieces.js`; `cherry`, `tablet` and `ghost` are pills) |
| `theme` | `preset` is a key of `THEMES` (`src/gfx/themes.js`); `custom` optionally overrides `sky`, `road`, `edge`, `neon` as `#rrggbb`. Optional: old files load as `acid` |
| `weapon` | `id` is a key of `WEAPONS` (`src/sim/weapons.js`), `cost` the pints needed (1-6). Optional: old files get the exhaust, 3 pints |
| `songId` | Entry in the song library, so the song is restored on reload. Files you load by hand have `songId: null` and need reloading |

Unknown piece types are dropped when a `Track` is built. Songs themselves are never stored in the project.

## Song library

`public/songs/index.json`:

```json
[ { "id": "john-b-keane", "name": "the legend", "track": "Inch Reef", "bpm": 129.998, "beats": 724, "theme": "acid", "soundcloud": "https://soundcloud.com/<artist>/<track>" } ]
```

`name` is the song's, shown on the radio and in the credits. `track` is what the racetrack is called everywhere else (`trackName` in `src/race/course.js`); without one it goes by the song's name.

`track`, `soundcloud`, `artist` (who the radio card credits, when it is not YERRMAAN), `samples` (a list of credits) and `ai` (a disclosure when part of the song is machine-made) are optional and added by hand; the importer keeps them on a re-import. The `id` is permanent (folders, share codes, leaderboards and room links use it), so renaming a song changes only `name`, here and in its `song.json`. Only https SoundCloud URLs are shown (`src/app/credits.js`).

`public/songs/<id>/song.json` (written by `tools/import-song.mjs`):

```json
{
  "id": "john-b-keane",
  "name": "the legend",
  "audio": "mix.mp3",
  "bpm": 129.998,
  "offset": 0.122,
  "beats": 724.0,
  "samples": { "drink": "drink.wav", "moderation": "moderation.wav", "boost": "boost.wav" },
  "events": "events.json",
  "cues": [ { "beat": 144, "kind": "drink" }, { "beat": 150.5, "kind": "moderation" } ],
  "layout": [ { "type": "straight", "zone": "echo" } ]
}
```

| Field | Notes |
|---|---|
| `audio`, `samples` | Files in the same folder. **Gitignored** (`*.mp3`, `*.wav`, ...). Re-run the importer on a new machine |
| `bpm`, `offset` | Authoritative; tempo detection is skipped for library songs. Measured by the importer against the mix (`offset` = seconds before beat 0; `bpm` slightly corrected for drift) |
| `samples.boost` | Optional. The race's boost sound; without it a soft synth swell plays |
| `theme` | Optional `{ "preset": "inferno" }`: the world this song races in. The index repeats `bpm`, `beats` and `theme` for the menu's track cards |
| `events` | Optional. File of instrument events (below); without it there is no rhythm layer |
| `beats` | Length of the exported mix in beats; the track layout lasts that many beats at race pace (`beats × UNITS_PER_BEAT` units) |
| `cues[].kind` | `drink` places a pint; `moderation` ends the pint boost. Other kinds are stored and ignored |
| `layout` | Applied to the project the **first** time the song is chosen; your later edits are kept |
| `radio` | Optional. Seconds where the menu radio may tune in: a bar-aligned lead-in about 3 s before each drop found in the waveform. Without it the radio picks a random point in the first 70% |
| `eventsFrom` | Present when the song had no Ableton set: the library song whose events it borrowed |
| `finishBeat` | Song beat where the race ends: where the outro starts (the generated track ends here). The builder's FILL / TRIM TO SONG aim at it, and a racer who finishes well before it has the music crossfaded to it. Written by the importer and `regenerate-layouts` |
| `setStartBeat` | Present when the mix is a release edit: the beat of the Ableton set where it starts. Events, cues and layout are already relative to the mix |

Cue `beat` is the clip's start position in the Ableton arrangement (beats from the start of the bounce). It is relative to the song, not the track; `beatToTrackS(beat)` maps it onto the track.


## Instrument events

`public/songs/<id>/events.json` (compact, no whitespace; written by the importer):

```json
{ "tick": 0.25, "kick": [0, 4, 8], "snare": [4, 12], "hat": [2, 6], "perc": [], "bass": [[0, 36], [8, 38]], "synth": [[16, 74]], "vocal": [] }
```

Times are integers in units of `tick` beats (a 16th note). `bass` and `synth` entries are `[tick, midiPitch]` (pitch may be null for audio tracks). One entry per tick per role; chords keep the top note. Beats are song-relative like cues. Read by `src/sim/rhythm.js`; see [Rhythm layer](../features/rhythm.md).

## Share code

`#race=<code>` in a URL carries a whole race: pieces, world, weapon, name and song id, packed into a few hundred bytes of URL-safe base64 (`src/share/trackCodec.js`, 170 pieces is under 600 characters). The byte layout is documented at the top of that file. **The order of `PIECES`, `ZONES`, `ITEMS`, `THEMES` and `WEAPONS` is part of the format**, so only ever append to those tables (`test/share.test.mjs` pins them). The code names a song by id but never contains audio. See [Online architecture](online.md).


## Challenge link

`#join=<code>`: URL-safe base64 of `{ "v": 1, "song": "<library id>" | "race": "<share code>", "host": "<name>", "char": "<character id>", "time": <ms> }` (`src/share/challenge.js`). `host` is cleaned to 24 safe characters on decode; `time` and `char` are optional. It never contains audio. See [Menu, characters, leagues, challenges](../features/menu-and-leagues.md).
