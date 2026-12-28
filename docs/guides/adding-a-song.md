# Adding a Song

Got a tune of your own? Bring it in. The importer works from an Ableton project. The importer reads the tempo and the position of every clip, turns named clips into cues, copies the audio, and gives you a starter track.

## You need

1. The Ableton project (`.als`).
2. A **bounce** of the finished track (`.mp3` or `.wav`) from the same arrangement. It can be a **release edit** that covers only part of the arrangement (see [Release edits](#release-edits)).
3. The one-shot samples your cues use (for example `johnbkeandrink.wav`), findable by clip name next to the project folder.

## Run it

```bash
npm run import-song -- \
  --als "~/Documents/tunes/John_B_Keane Project/Acid_1.als" \
  --audio "~/Documents/tunes/ah sure another john b keane.mp3" \
  --id john-b-keane --name "John B Keane" \
  --cue drink=johnbkeandrink --cue moderation=johnbkeaninmoderation
```

| Option | Meaning |
|---|---|
| `--als`, `--audio` | The project and its bounce |
| `--id` | A slug; the folder `public/songs/<id>/` |
| `--name` | Display name |
| `--cue kind=clipName` | Every **audio clip named `clipName`** becomes a cue `{ beat, kind }`. Repeatable |
| `--samples-dir` | Where to find the cue samples (default: the folder above the project) |
| `--theme preset` | The world (`acid`, `ice`, `inferno`, `toxic`, `mono`) the song races in; the menu shows it on the track card |
| `--role "Track name=role"` | Fix a track whose role the rules misread (`kick`, `snare`, `hat`, `perc`, `bass`, `synth`, `vocal`). `"Kit name:13=hat"` fixes one drum pad. Repeatable |
| `--boost-sample file` | Slice the race's **boost sound** from one of your samples. `--boost-start s` (or `auto` for the loudest stretch) and `--boost-len s` (default 1.5) |
| `--bpm`, `--beats` | Override the tempo or length if the project or bounce misleads |
| `--offset s`, `--keep-bpm` | Force the beat-grid offset, or stop the importer correcting the tempo |
| `--fit-drums` | When the set and the bounce disagree about when the kick and bass play (mixer automation, an edit made after the export), the bounce wins: kick and bass are dropped from runs of 2+ bars where the mix has no low end, and a kick is put on every beat of loud bars the set leaves empty. It prints the bars it changed. Opt-in, because the low-end rule is too blunt for songs whose bass comes and goes ([decision 040](../decisions/040-mix-decides-the-drums.md)) |
| `--set-bounce file` | For a release edit: a bounce of the **whole** arrangement from bar 1, used to find where the edit starts. `--start-beat n` gives the start by hand instead |

It prints the tempo, the number of cues per kind, which role each instrument track got, how many events each role has, the measured beat-grid offset and tempo (with a lock confidence), the song length in beats (measured from the bounce, because an arrangement can run past it), which layout it used, and the radio's entry points.

## What you get

```
public/songs/john-b-keane/
  song.json        tempo, offset, length, cues, layout   (commit this)
  events.json      when each instrument plays            (commit this)
  mix.mp3          the bounce                            (gitignored)
  drink.wav        cue samples                           (gitignored)
  moderation.wav
  boost.wav        the sliced boost sound                (gitignored)
public/songs/index.json   the library list        (commit this)
```

To link the song to SoundCloud, add `"soundcloud": "https://soundcloud.com/..."` to its entry in `index.json`; it shows on THE MUSIC screen and the results card, and survives a re-import. Credit anything you sample in `"samples": ["..."]`, and say so in `"ai": "..."` if any part is AI-generated; both show under the song. The song is covered by `MUSIC-LICENSE.md`.

Reload the page and pick the song from **LIBRARY**. The first time you choose it the layout replaces your current track.

## Instrument roles

The importer reads *every audible track* of the set (`tools/lib/tracks.mjs`) and decides what each is (`tools/lib/roles.mjs`):

1. by **name**: `kick`, `snare|clap|rim`, `hat|shaker|tamb`, `crash|ride|bodhran|perc|tom`, `vocal|yu-ming|chop|recording|voice`;
2. a **drum rack** (DrumGroupDevice): standard General MIDI pads map directly (36 kick, 38 snare, 42/46 hat); a custom rack is read from how each pad is played (backbeat -> snare, busy -> hat, sparse downbeat -> kick, else perc);
3. otherwise a **MIDI** track is `bass` if its median pitch is under 48, else `synth`; a lone middle-C trigger is `perc`;
4. muted tracks and unrecognised audio tracks are ignored.

Check the printed list; anything wrong is fixed with `--role`. The result is `events.json`: ticks of a 16th note per role, melodic roles with their pitch. Hits of the same role on one tick collapse; chords keep the top note.

## Timing: offset and tempo

An MP3 starts a little late (encoder padding) and a bounce can run a hair fast or slow against the set's tempo. Over six minutes that is enough to make a tap feel off. The importer slides the set's kick positions over the low-passed mix in 120-beat windows and fits a line: the intercept becomes `offset`, the slope a corrected `bpm` (limited to 0.2%). The **lock confidence** says how sharp the match is: under 1.5 it warns that this probably isn't the right bounce for this `.als`. See [decision 019](../decisions/019-timing-alignment.md).

## Release edits

An arrangement often has sketches and jams past (or before) the part you would release.

* **A bounce of the set as it is now, from bar 1** (you rearranged the set, then exported): import it as `--audio` like any bounce. Nothing else is needed.
* **A section cut from a bounce** (exported from a later bar, or trimmed afterwards): pass the whole-set bounce it was cut from as `--set-bounce`:

```bash
npm run import-song -- --als "~/Documents/tunes/mumbro Project/mumbro_top.als" \
  --audio "~/Documents/tunes/mumbro_top (release).mp3" --set-bounce "~/Documents/tunes/mumbro_top.mp3" \
  --id mumbro-top --name "Mumbro Top" ...
```

The importer finds the edit's audio inside the whole-set bounce (the loudness curves match almost exactly: it prints an **audio match** near 1.00, and warns under 0.8). It then moves every instrument event, cue and clip back by that many beats, drops whatever falls outside the edit, and stores the start as `setStartBeat` in `song.json`. The races, the radio and the downloads then carry only the release edit. A hand-built layout (`tools/layouts/<id>.mjs`) was written for the whole set, so the importer warns: check that it still lines up.

The events come from the `.als`, so the mix must be a bounce of **that version** of the set. If you rearranged a copy of the set, or the bounce came from an older save, point `--als` at the matching file (Ableton keeps old saves in the project's `Backup/` folder). Check the **lock confidence** after an import: a mix that matches its set locks well above 1.5 (the release edits imported in December 2026 locked at 4 to 7).

## A song with no Ableton set

A track you only have as audio (a rework, an edit made in a DJ set) can still be raced:

```bash
npm run import-song -- --audio "~/Documents/tunes/double drop edit.mp3" --events-from john-b-keane --bpm 130 \
  --theme toxic --id double-dropping-yokes --name "Double Dropping Yokes (rework)"
```

`--bpm` is required. The beat grid is found from the mix, assuming a kick on every beat (check the lock confidence). With no instrument tracks to read, it **borrows another library song's events** (`--events-from`) for the orbs and the road's texture: cut to length, or looped by whole 16-bar phrases if that song is shorter. They follow the other song's arrangement, not this one's, which is fine for texture. `song.json` records `eventsFrom`.

## Naming the track

`--name` is the song's name, for the radio and the credits. The racetrack has its own: add `"track": "Inch Reef"` to the song's entry in `public/songs/index.json`. Ours are Irish surf spots. A re-import keeps it.

## Radio entry points

The importer also reads the mix's waveform for places the menu radio can tune in to: the bars where the low end comes back after a breakdown (the drops), in the first 80% of the song, at least 16 bars apart. When a song has fewer than three drops, loud phrase starts fill in. The radio tunes in about 3 seconds early, in whole bars (2 bars at 132 BPM), so a listener hears the build and then the drop. They are stored as `radio` (seconds, lead-in included) in `song.json`. `npm run radio-entries [ids]` finds them again for mixes already in `public/songs/`, without the Ableton set (`tools/lib/entryPoints.mjs`).

## The boost sound

`--boost-sample` slices a short piece of one of your own samples (reversed chops make natural swells; pads and vocals work too), fades the ends, trims the top end, normalises the loudness and writes `boost.wav`. The game plays it softly on the next 16th. Without one it falls back to a gentle synth swell. See [Rhythm layer](../features/rhythm.md).

## Layouts

* If `tools/layouts/<id>.mjs` exists and lasts the song at race pace (within 8 beats; [decision 034](../decisions/034-race-pace.md)), it is used. One that doesn't fit gets a warning and a generated track instead. See [Hand-building a layout](hand-building-a-layout.md).
* Otherwise, if the song has instrument events, `tools/lib/generateFromEvents.mjs` builds the track from the arrangement: see [Generating a track from a song](../features/generated-tracks.md).
* With no events, `tools/lib/generateLayout.mjs` makes one: as long as the song, calmer where the arrangement is sparse and busier where it is dense, no gauntlets near the pints, circuit balanced so it doesn't spiral.

## New machine, no audio

The audio is gitignored. On a fresh clone `song.json` is there but the audio isn't; run the importer again with your local files to restore it.

## Cue kinds

| Kind | Effect |
|---|---|
| `drink` | A pint on the track at that beat |
| `moderation` | Ends the pint boost when the song reaches it |

See [Pints & song cues](../features/pints-and-cues.md). To add a kind, see its "Authoring tips".

## Troubleshooting

* *"no clips matched your --cue names"*: the error lists clip names it did see. Clip names are matched case-insensitively against the **clip name** in the arrangement, not the file name.
* *Track and song lengths differ*: re-run with `--beats` to force the length, or use the inspector's FILL/TRIM.
* *Tempo looks half or double*: library songs use the project tempo, so this only affects songs you load by hand; use the BPM box and the half/double buttons.


## The whole catalogue

`sh tools/import-catalogue.sh` re-imports every song with the options used so far (paths are this machine's: edit them on another).
