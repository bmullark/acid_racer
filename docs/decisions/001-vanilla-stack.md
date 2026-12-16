# 001. Vanilla JavaScript, Three.js and Web Audio on Vite

**Status:** Accepted

## Context

The brief was a browser game with a 90s look and a soundtrack that is part of the race, built by a professional JavaScript engineer as a portfolio piece. The audio needs filter sweeps, Doppler, beat-synced delay and sample-accurate one-shots; the visuals need a cheap, flat, low-resolution look.

## Decision

Plain ES modules with JSDoc, **Three.js** (vertex colours, unlit materials, 288 px internal height upscaled with `image-rendering: pixelated`), the **Web Audio API** with no audio library, and **Vite** for dev server and build. No UI framework; the DOM is built with a 20-line `el()` helper. Tests use the built-in `node --test`; lint is ESLint 9 flat config.

## Consequences

* Almost no dependencies (Three.js only), fast builds, nothing to upgrade.
* No type checker; JSDoc and tests carry the load. Revisit TypeScript only if the codebase outgrows that.
* The low-res look is a rendering choice, not an asset pipeline, so there are no textures to author.

## Alternatives considered

Unity/Godot WebGL (heavy, opaque to read, poor Web Audio control); React + react-three-fiber (a framework between the reader and the simulation); Tone.js (the native nodes already do everything needed).
