# Adding a Song

You can import any of your own Ableton projects. The importer reads the tempo and the position of every clip, turns named clips into cues, copies the audio, and gives you a starter track.

## You need

1. The Ableton project (`.als`).
2. A **bounce** of the finished track (`.mp3` or `.wav`) from the same arrangement.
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
| `--bpm`, `--beats` | Override the tempo or length if the project or bounce misleads |

It prints the tempo, the number of cues per kind, the song length in beats (measured from the bounce, because an arrangement can run past it), and which layout it used.

## What you get

```
public/songs/john-b-keane/
  song.json        cues, tempo, length, layout   (commit this)
  mix.mp3          the bounce                    (gitignored)
  drink.wav        cue samples                   (gitignored)
  moderation.wav
public/songs/index.json   the library list        (commit this)
```

Reload the page and pick the song from **LIBRARY**. The first time you choose it the layout replaces your current track.

## Layouts

* If `tools/layouts/<id>.mjs` exists, it is used. See [Hand-building a layout](hand-building-a-layout.md).
* Otherwise `tools/lib/generateLayout.mjs` makes one: as long as the song, calmer where the arrangement is sparse and busier where it is dense, no gauntlets near the pints, circuit balanced so it doesn't spiral.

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
