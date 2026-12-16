# ACID RACER

A browser-based, 90s-style (WipEout / SSX Tricky) anti-grav racer with a **track builder** where the
track is laid out against a song - and the song reacts to the race.

```
npm install
npm run dev       # http://localhost:5173
npm test          # headless sim checks (jumps clear at 90/120/160 BPM, pads, tricks...)
```

Stack: Vite + Three.js (rendered at 240p and upscaled with nearest-neighbour for the PS1 look) +
Web Audio API. No assets: the demo song is synthesised offline at startup.

## Builder
* Pick pieces from the palette - each is added **after the selected piece** (like a THPS park editor).
  `1-0` quick-add, `←/→` select, `Del` remove, `[ ]` reorder, `⌘Z` undo, `F` frame the whole track.
* Load your own song (mp3/wav/ogg, or drag it onto the window). Tempo and beat phase are detected; fix
  with the BPM box / ½ / ×2 if the detector picked the wrong octave.
* Every piece is a whole number of **beats long at cruise speed**, so the timeline at the bottom shows
  exactly where each piece lands against the waveform, beat grid and detected drops. Use *Fill/Trim to
  song* to match the track to the song length. Space previews the music.
* **Music zones** (per piece): *Tunnel* (low-pass), *Echo Canyon* (beat-synced delay), *Hype Riser*
  (high-pass sweep that builds across consecutive riser pieces, then opens on exit).
* Tracks autosave to localStorage and can be exported/imported as JSON (the song itself is not stored).

## Pieces
Straights, 45/90 degree turns, hills, **Jump** (gap + landing ramp), **Booster** pads,
**Wall Ride** half-pipe (riding the wall builds boost), **Gauntlet** (obstacles).

## Racing
`← →` steer · `↑` throttle · `↓` brake · `Space` in the air = trick (hold to spin, release to finish
the rotation; land aligned for a boost, botch it and you crash) · `R` restart · `Esc` back to builder.

## How the music reacts
Signal chain: `song → high-pass → low-pass → master (+ beat-synced echo send)`; synthesized FX sit beside it.
* **Air time** closes the low-pass (SSX-style muffle); landing snaps it open with a thump.
* **Boost pads / trick landings** flick a high-pass riser, whoosh and echo throw.
* **Crashes** dive the low-pass, duck the mix and add noise + sub hit.
* **Wall riding** sweeps a resonant low-pass in time with the tempo.
* **Rivals** each get a Doppler/stereo-panned engine voice; being chased adds a rising tension tone and
  thins the low end.
* Wind scales with speed; rail scrapes add a filtered-noise scrape.
* Track and ship physics run in "beat time" (`dt × bpm/120`) so every track plays identically at any tempo.

## Layout
```
src/sim      pure simulation (pieces, track sampling, ship physics, AI) - no DOM, unit-tested in Node
src/audio    analysis (BPM/beat/drops), offline demo synth, reactive audio engine
src/gfx      Three.js world: track meshes, sky, ships, particles
src/ui       builder (palette, inspector, timeline, orbit camera)
src/race.js  race loop, HUD, camera, audio state hookup
```

## Your own songs (Ableton import)

```
node tools/import-song.mjs \
  --als "~/Documents/tunes/John_B_Keane Project/Acid_1.als" \
  --audio "~/Documents/tunes/ah sure another john b keane.mp3" \
  --id john-b-keane --name "John B Keane" \
  --cue drink=johnbkeandrink --cue moderation=johnbkeaninmoderation
```

Reads tempo and clip positions from the `.als`, copies the bounce and cue samples into `public/songs/<id>/`
(audio is gitignored), and generates a track layout exactly as long as the song. Pick it from the LIBRARY menu.

- `drink` cues become collectable **pints** placed where the song plays the sample. Collecting one retriggers the sample and gives a full boost for 1 s; the boost is cut when the next `moderation` cue plays.
- Banked corners have a raised outer wall (bobsleigh); wall rides and corners carry **wall boost pads**; any piece can get an **orb trail**.
- **SPACE** hops (clears obstacles, bridges gaps); SPACE again / SHIFT in the air spins for a trick boost. Ramps now launch slow ships at a safe speed.
