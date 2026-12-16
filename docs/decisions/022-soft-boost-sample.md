# 022. The boost is a soft slice of the artist's own sample, on the beat grid

**Status:** Accepted

## Context

The synthesised boost (a band-passed noise sweep up to 7 kHz, a sawtooth rise and a 380 Hz high-pass thinning the mix) was harsh against the songs. The request: take a sample from the Ableton file so race and music blend.

## Decision

The importer slices `boost.wav` from one of the artist's samples (`--boost-sample`, optionally the loudest stretch with `--boost-start auto`): fade in and out, low-pass at 6 kHz, loudness-normalised. At runtime `SoundEffects.boost` plays it through a gentle low-pass with a soft attack into the effects bus (so it shares the music's echo), at a gain that sits it under the mix, and **starts it on the song's next 16th note** (immediately if within 40 ms after one). The synth fallback is a quiet sine swell with a breath of noise; the mix's high-pass lift is 160 Hz instead of 380.

## Consequences

* Each song brings its own boost sound: a reversed vocal chop for Oro Mo Bhadin, a wavetable pad for Yu Ming Lush, a vocal swell for Well Below Remix, a wail for Mumbro Top, a guitar note for Drowsie Maggie, a lush pad for John B Keane.
* The chosen slices were picked by rule (`auto` takes the loudest 1.8 s), **not by ear**; they may need swapping for a nicer slice.
* The grid quantisation delays a boost by up to one 16th (about 114 ms) when it fires off the grid.
* The wall-ride pad boost shares the sound.

## Alternatives considered

Keep the synth and just lower its level (still not the song's sound); pitch-shift the sample to the song's key (needs key detection, which the events could provide later); play on the exact event (feels out of the groove).
