# 033. The menu radio plays through its own `<audio>` element, not the AudioEngine

**Status:** Accepted

## Context

The landing page should play the artist's songs like a game radio station: random order, a random starting point in the first song, and a card that links to SoundCloud ([features/menu-and-leagues.md](../features/menu-and-leagues.md#the-radio)). It is there to promote the music. The game already has an audio engine, but the engine holds a single song: the builder's song, or the song of the course being raced. It decodes the whole mix into memory before it can play, which is needed for beat analysis and the reactive filters.

## Decision

* **`MenuRadio` (`src/audio/menuRadio.js`) streams each song through an HTML `<audio>` element.** It never touches `app.audio`.
  * Playback starts as soon as enough of the mix has arrived; nothing is decoded in full.
  * Seeking to a random point uses ordinary HTTP range requests, which both Vite and nginx serve.
  * The engine keeps the builder's song, so going from the menu to BUILD TRACK needs no reload.
* **The radio follows the mode.** `app.setMode` turns it on in the menu and off everywhere else, and it resumes where it paused. Race music still goes through the engine and `ReactiveMix` as before. The radio is plain playback with no game state, so the "audio params are smoothed" rule has nothing to smooth.
* **The choices are pure** (`src/audio/radioPlaylist.js`): the next song never repeats the last one, and the first song is joined at one of its entry points. Both are tested with an injected random function.
* **Entry points are found offline, from the waveform** (`tools/lib/entryPoints.mjs`, run by the importer and by `npm run radio-entries`), not in the browser. The `<audio>` element never decodes the mix, so the page has no waveform to read. Reading it once at import time costs nothing per visit, and the result is a handful of numbers in `song.json`. An entry point is a bar where the energy under 150 Hz at least 1.5× what it was the two bars before (a drop), leading into 8 bars at least as loud as the song's median. Every bar is checked, because arrangements do not keep to an 8-bar grid (John B Keane's drops sit 4 bars off it). The stored time is a lead-in about 3 seconds ahead of the drop, rounded to whole bars, so a listener never lands in the middle of a drop. A song with no entry points falls back to a random point in its first 70%.
* **Autoplay.** Browsers allow sound only after a gesture, so the radio retries on the first `pointerdown` or `keydown` anywhere on the page. Until then the card reads TAP TO TUNE IN.
* **Links.** Each card links to the song's `soundcloud` URL, or to the artist's SoundCloud page when the song has none (`listenUrl` in `src/app/credits.js`). Links open in a new tab with `noopener noreferrer`.

## Consequences

* Two players exist side by side. They never sound at once, because the radio is paused whenever the engine plays.
* A song whose audio is missing (a fresh clone, where audio is gitignored) fails to load and the radio moves on. Once every song has failed, it stops trying.
* Each visit streams up to one song's mp3 that the player may never race. That cost is accepted for what the radio is for.
