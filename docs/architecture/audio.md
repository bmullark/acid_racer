# Audio

The music isn't playing over the race; it's in it. All of this lives in `src/audio/`. `AudioEngine` (`engine.js`) is the facade the rest of the game uses; everything else is a collaborator it owns.

| File | Role |
|---|---|
| `engine.js` | Owns the `AudioContext`; loads songs and samples; the transport (play, stop, fade, song time, beat position) |
| `graph.js` | Builds the node graph once and returns it as a plain object of named nodes |
| `reactiveMix.js` | Turns game state into smoothed filter/gain parameters every frame |
| `soundEffects.js` | One-shot synthesised effects (boost, crash, land, trick...) |
| `analysis.js` | Tempo, beat phase, waveform peaks and drop detection for a decoded buffer |
| `demo.js` | A built-in 128 BPM acid track rendered offline, so the game works without any file |

## The node graph

```
song ─► musicGain ─► highpass ─► lowpass ─► level ─► master ─► compressor ─► speakers
                                    │                  ▲
                                    └─► echoSend ─► delay(+feedback, tone) ─┘

wind / scrape / riser noise, rival engines, tension tone, one-shots ─► fx (FX_LEVEL 0.45) ─► master (no echo: echoed engines smeared the song)
```

Gameplay never touches nodes directly. It calls `engine.update(dt, state)` (reactive) or `engine.sfx.*` (one-shots).

## The reactive mix

`ReactiveMix.update(dt, state, env)` runs once per frame. `state` is built by `race/audioState.js`:

`{ speed01, boost, air, airTime, crash, wall, scrape, zone, zoneT, vs, rivals: [{ds, dx, vs}] }`

| Game state | Effect on the music |
|---|---|
| Air time | Low-pass dives toward 2.4 kHz over 0.7 s (muffled in the air), snaps open on landing |
| Boost | High-pass riser: the mix thins above boost 0.6 |
| Crash | Low-pass dives to ~450 Hz and the level dips |
| Wall ride | Resonant low-pass sweep locked to half the tempo |
| Rival proximity | Rival engines fade in (Doppler by closing speed, panned by lateral offset); a tension tone rises; being chased counts double |
| Zone | See [Music zones](../features/music-zones.md) |

All values pass through `smooth(cur, target, dt, tau)`, with a quick time constant when *opening* a filter (the "snap") and a slower one when closing. **Never set an `AudioParam` directly from gameplay code**; it clicks and it fights the smoothing.

The **boost** is a soft sound, not a sweep: the song's own `boost` sample (a slice of the artist's sound, low-passed and faded) or, without one, a quiet sine swell. It is quantised to the song's next 16th note by `AudioEngine.secondsToGrid` (no delay within 40 ms after a grid line). `SoundEffects` takes `hooks = { samples, grid }` from the engine for this. `tap()` and `pluck(pitch)` are the tiny sounds of the rhythm layer; the pluck is tuned to the melody note collected. Samples are cleared (`clearSamples`) when a new song loads, so one song's boost never plays in another.

Sound effects nudge the same `params` object (a boost briefly raises the high-pass; a crash drops the low-pass), so a hit always feels part of the song.

## Song loading and cues

`loadArrayBuffer(data, name, known)` decodes and analyses a file. `known = { bpm, offset, cues, id }` overrides detection, which the song library always supplies. `setSong` stores the song as:

```
{ name, buffer, bpm, offset, peaks, drops, duration, detectedBpm, cues, id }
```

`addSample(kind, bytes)` decodes a one-shot from the song (for example the "drink" vocal); `playSample(kind)` plays it to the master bus, bypassing the music filters so it always cuts through.

## Transport

* `play(offset, {loop})` starts the song. The race plays with `loop: true`.
* `songTime()` is loop-aware seconds; `songBeat()` is the position in beats; `beatPhase()` is 0..1 within the beat (drives the track pulse).
* `fadeOut(seconds)` ramps `musicGain`.
* `playOut()` lets a looping song run to its end instead of going round.
* `skipTo(beat)` crossfades a playing song over one beat to the bar of `beat`, at the same place inside the bar. The race uses it to put the outro on the finish line ([decision 042](../decisions/042-song-sync.md)).

The race starts the music on the beat: the countdown is 3-2-1-GO, a number every two beats, and the song starts exactly on GO.

## Tempo analysis (`analysis.js`)

Onset strength (low band weighted, since kicks carry the beat) -> autocorrelation at fractional lags with a log-tempo prior (centred on 125 BPM) -> refine to 0.02 BPM -> beat phase by scanning offsets. Drops are the largest rises in 0.5 s RMS over 4 s windows. Halving/doubling is the common failure, hence the BPM box and the half/double buttons.

## The demo song (`demo.js`)

Rendered offline in **8-bar chunks** (`CHUNK = 8`, plus a 5 s ring-out tail) and mixed into one buffer. A single graph of ~4,000 nodes took ~76 s to render in Chrome; eight small graphs take ~5 s.
