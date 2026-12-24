# Track builder

If you ever lost a weekend to the park editor in Tony Hawk's Pro Skater, you'll be right at home. Pick a piece, click again to keep going. New pieces are inserted **after the current selection**, so the track grows from the cursor.

Code: `src/ui/editor.js` composes `orbitCamera.js`, `piecePalette.js`, `inspector.js`, `timeline.js`, `hotkeys.js` and `layoutTools.js`.

## Layout

| Area | What it does |
|---|---|
| Top bar | Track name, song library, demo song, load song, BPM (with half / double), preview, resolution, export / import / reset, RACE |
| Palette (left) | One button per piece; click or press its number key |
| 3D view | The track. Drag to orbit, shift/right-drag to pan, wheel to zoom, click a piece to select it |
| Inspector (right) | The selected piece: start time, length, music zone, items, move/duplicate/delete. Below it: track vs song length with FILL / TRIM |
| Timeline (bottom) | Waveform, beat grid, detected drops, song cues (gold = drink, cyan = moderation), and every piece laid out in song time |

## Hotkeys

| Key | Action |
|---|---|
| `1`-`9`, `0` | Add a piece (the palette shows each key) |
| `Left` / `Right` | Select previous / next piece |
| `Delete` / `Backspace` | Remove the selected piece |
| `[` `]` | Move the selected piece earlier / later |
| `Cmd/Ctrl+Z`, `+Shift` | Undo / redo (100 steps) |
| `F` | Frame the whole track |
| `Space` | Preview the song from where you left off |
| `Enter` | Race |

## Building against a song

The timeline lays the song along the track at **race pace**: the speed of a racer holding the throttle and boosting often, 1.55 times cruise ([decision 034](../decisions/034-race-pace.md), [042](../decisions/042-song-sync.md)). So it shows which part of the song you will hear on each piece in a real race, and a track that fills the song lasts about as long as it. The palette and inspector give each piece's length in song beats at that pace. The inspector shows the track length against the song length (green within 4 s). **FILL TO SONG** appends straights; **TRIM TO SONG** removes pieces from the end. For a library song both aim at the **FINISH · OUTRO** line on the waveform (`finishBeat`): the finish line goes where the outro starts, so the last peak is the race's finish and the outro plays over the results. A song loaded from a file has no finish line, so they aim at its end. Click the waveform to preview from that point.

Changing the BPM re-times the timeline, not the track: the track keeps its beat lengths.

## Zones and items

* **Music zone** (`none`, `tunnel`, `echo`, `worm`, `hype`) is applied per piece; see [Music zones](music-zones.md). A new piece inherits the zone of the piece before it.
* **Items:** `ORB TRAIL` adds six collectable orbs along a piece. Wall rides and banked corners get wall boost pads automatically.

## Persistence

Every change autosaves to `localStorage`. **EXPORT** downloads JSON, **IMPORT** (or drag a `.json` onto the page) loads one. **RESET** replaces the track with the starter layout. A project remembers its song if it came from the library. See [Data formats](../architecture/data-formats.md).

## Internals worth knowing

* `Editor.refresh()` rebuilds the `Track`, re-sends it to the `World` and re-renders the inspector and timeline. Panels never render themselves in response to each other; they all go through `refresh`.
* `Timeline` and `Inspector` receive the editor (or a `view()` function) rather than long argument lists.
* Layout helpers (`layoutTools.js`) are pure functions of pieces, song and BPM.


## Terrain pieces

For when flat won't do: **Steep Up / Down** (30 units over 60), **Sweep Left / Right** (long, strongly banked 90s, 12 beats), **Loop / Loop (L)** (a full vertical circle that drifts to the right / left), **Corkscrew / Corkscrew (L)** (a barrel roll that carries straight on) and **Turning Cork L / R** (a loop that comes out turned 90 degrees). See [Terrain](terrain.md).

## World & weapon panel

At the top of the inspector, **WORLD & WEAPON** picks the race's look (five presets and four colour overrides: sky, road, edge, neon) and its weapon (type and how many pints it costs). They are stored in the project, undo with it, export with it and travel in share links. See [Worlds](worlds.md) and [Weapons](weapons.md).

## Portals and sharing

The inspector's ITEMS row has **GHOST PORTAL** and **TABLET PORTAL**: drive through one for a couple of seconds of invincible speed. See [Portals](portals.md). **SHARE** copies a link that contains the whole race.
