# Track builder

If you ever lost a weekend to the park editor in Tony Hawk's Pro Skater, you'll be right at home. Pick a piece, click again to keep going. New pieces are inserted **after the current selection**, so the track grows from the cursor.

Code: `src/ui/editor.js` composes `orbitCamera.js`, `piecePalette.js`, `inspector.js`, `timeline.js`, `hotkeys.js`, `builderDock.js` (phones) and `layoutTools.js`.

## Layout

| Area | What it does |
|---|---|
| Top bar | Track name, song library, demo song, load song, BPM (with half / double), preview, resolution, export / import / reset, RACE |
| Palette (left) | One button per piece; click or press its number key |
| 3D view | The track. Drag to orbit, shift/right-drag to pan, wheel to zoom, click a piece to select it |
| Inspector (right) | The selected piece: start time, length, music zone, items, move/duplicate/delete. Below it: track vs song length with FILL / TRIM |
| Timeline (bottom) | Waveform, beat grid, detected drops, song cues (gold = drink, cyan = moderation), and every piece laid out in song time |

## On a phone or tablet

Anything you touch rather than click, and any window under 900 px wide or 560 px tall, gets the **compact** layout: the same panels, stacked so that nothing overlaps ([decision 046](../decisions/046-compact-builder.md)).

| Area | What it does |
|---|---|
| Top bar | Name, PREVIEW, RACE, and **☰** for everything else: song, BPM, share, import, export, reset, menu, account |
| 3D view | Drag to turn, two fingers to move and zoom, tap a piece to select it |
| Tools | ◀ ▶ select, UNDO, REDO, DEL, and FIT for the whole track |
| Timeline | Opens close enough to tap a piece. Drag to scroll, pinch to zoom, tap the waveform to preview from there. The thin bar underneath shows where you are in the song |
| Tabs | PIECES, EDIT (the selected piece) and WORLD share one drawer. Tap the open tab to shut it and get a bigger view |

Held sideways, the drawer moves to the right-hand side. `ui/compact.js` decides which layout you get and puts `compact` on `<body>`; `styles/builder-compact.css` does the rest. `?touch` on the address shows it on a desktop.

## Hotkeys

| Key | Action |
|---|---|
| `1`-`9`, `0` | Add a piece (the palette shows each key) |
| `Left` / `Right` | Select previous / next piece |
| `Delete` / `Backspace` | Remove the selected piece |
| `[` `]` | Move the selected piece earlier / later |
| `Cmd/Ctrl+Z`, `+Shift` | Undo / redo (100 steps) |
| `F` | Frame the whole track, however long, turned to suit the screen |
| `Space` | Preview the song from where you left off |
| `Enter` | Race |

## Building against a song

The timeline lays the song along the track at **race pace**: the speed of a racer holding the throttle and boosting often, 1.55 times cruise ([decision 034](../decisions/034-race-pace.md), [042](../decisions/042-song-sync.md)). So it shows which part of the song you will hear on each piece in a real race, and a track that fills the song lasts about as long as it. The palette and inspector give each piece's length in song beats at that pace. The inspector shows the track length against the song length (green within 4 s). **FILL TO SONG** appends straights; **TRIM TO SONG** removes pieces from the end. For a library song both aim at the **FINISH · OUTRO** line on the waveform (`finishBeat`): the finish line goes where the outro starts, so the last peak is the race's finish and the outro plays over the results. A song loaded from a file has no finish line, so they aim at its end. Click the waveform to preview from that point.

Changing the BPM re-times the timeline, not the track: the track keeps its beat lengths.

## Zones and items

* **Music zone** (`none`, `tunnel`, `echo`, `worm`, `hype`) is applied per piece; see [Music zones](music-zones.md). A new piece inherits the zone of the piece before it.
* **Items:** `ORB TRAIL` adds five collectable orbs in an arc along a piece, `PINT` a pint. Wall rides and banked corners get wall boost pads automatically, and some runs of them a [surf line](racing.md#surf-lines).

## Persistence

Every change autosaves to `localStorage`. **EXPORT** downloads JSON, **IMPORT** (or drag a `.json` onto the page) loads one. **RESET** replaces the track with the starter layout. A project remembers its song if it came from the library. See [Data formats](../architecture/data-formats.md).

## Internals worth knowing

* `Editor.refresh()` rebuilds the `Track`, re-sends it to the `World` and re-renders the inspector and timeline. Panels never render themselves in response to each other; they all go through `refresh`.
* `Timeline` and `Inspector` receive the editor (or a `view()` function) rather than long argument lists.
* `pointerGestures.js` turns pointer events into taps, drags and pinches for both the 3D view and the timeline. `TimelineWindow` (the part of the song on show) and `framePoints` (the FIT camera) are pure, and tested in `test/builderView.test.mjs`.
* Layout helpers (`layoutTools.js`) are pure functions of pieces, song and BPM.


## Terrain pieces

For when flat won't do: **Steep Up / Down** (30 units over 60), **Sweep Left / Right** (long, strongly banked 90s, 12 beats), **Loop / Loop (L)** (a full vertical circle that drifts to the right / left), **Corkscrew / Corkscrew (L)** (a barrel roll that carries straight on) and **Turning Cork L / R** (a loop that comes out turned 90 degrees). See [Terrain](terrain.md).

## World & weapon panel

At the top of the inspector, **WORLD & WEAPON** picks the race's look (five presets and four colour overrides: sky, road, edge, neon) and its weapon (type and how many pints it costs). They are stored in the project, undo with it, export with it and travel in share links. See [Worlds](worlds.md) and [Weapons](weapons.md).

## Portals and sharing

The inspector's ITEMS row has **CHERRY PILL**, **MITSI PILL** and **GHOST PILL** (weakest to strongest): hit one for a few seconds of invincible speed. See [Portals](portals.md). **SHARE** copies a link that contains the whole race.
