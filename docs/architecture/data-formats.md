# Data Formats

## Project (autosaved and exported)

Autosaved to `localStorage` under `acid_racer.project.v1`; **EXPORT** downloads the same JSON as `<name>.acidtrack.json`.

```json
{
  "app": "acid_racer", "v": 1,
  "name": "JOHN B KEANE",
  "bpmOverride": null,
  "songName": "John B Keane",
  "songId": "john-b-keane",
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
| `pieces[].items` | `none` or `orbs` (`ITEMS` in `pieces.js`) |
| `songId` | Entry in the song library, so the song is restored on reload. Files you load by hand have `songId: null` and need reloading |

Unknown piece types are dropped when a `Track` is built. Songs themselves are never stored in the project.

## Song library

`public/songs/index.json`:

```json
[ { "id": "john-b-keane", "name": "John B Keane" } ]
```

`public/songs/<id>/song.json` (written by `tools/import-song.mjs`):

```json
{
  "id": "john-b-keane",
  "name": "John B Keane",
  "audio": "mix.mp3",
  "bpm": 130,
  "offset": 0,
  "beats": 724.0097,
  "samples": { "drink": "drink.wav", "moderation": "moderation.wav" },
  "cues": [ { "beat": 144, "kind": "drink" }, { "beat": 150.5, "kind": "moderation" } ],
  "layout": [ { "type": "straight", "zone": "echo" } ]
}
```

| Field | Notes |
|---|---|
| `audio`, `samples` | Files in the same folder. **Gitignored** (`*.mp3`, `*.wav`, ...). Re-run the importer on a new machine |
| `bpm`, `offset` | Authoritative; tempo detection is skipped for library songs |
| `beats` | Length of the exported mix in beats; the track layout sums to `round(beats)` |
| `cues[].kind` | `drink` places a pint; `moderation` ends the pint boost. Other kinds are stored and ignored |
| `layout` | Applied to the project the **first** time the song is chosen; your later edits are kept |

Cue `beat` is the clip's start position in the Ableton arrangement (beats from the start of the bounce). It is relative to the song, not the track; `beatToTrackS(beat)` maps it onto the track.
