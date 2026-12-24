# Wormhole

A closed tube of light, seen from the driver's seat, for when the tune is about to go off. Set a piece's music zone to **WORM**. Several worm pieces in a row form one tube.

Code: `src/gfx/wormhole.js` (geometry + shader), `src/race/cameraRig.js` (cockpit), `src/audio/reactiveMix.js` (filter sweep), `src/styles/hud.css` (cockpit frame).

## Geometry

For each contiguous run of solid worm samples `buildTube` sweeps a half-ellipse from the left road edge to the right edge: width follows `halfWL`/`halfWR` (so a corner's outside wall is inside the tube), height is 8.5 plus 60% of any wall height. The roof meets the road edge, so the tube is closed overhead.

## Shader

One `ShaderMaterial` shared by every tube. Each vertex carries `aUv = (distance along track, angle 0..1)`. The fragment shader composes:

* **rings** that rush toward the camera (`fract(s * 0.07 + time * 1.3)`)
* **spokes** around the tube
* **dashed warp streaks** along it
* a **hue** that drifts with distance, angle and time
* a **beat pulse** (`uBeat`) from `World.update`

Uniforms: `uTime`, `uBeat`, `uAlpha`. In the builder `uAlpha` is 0.22 so you can see the track inside; in the race it is 1.

## Cockpit camera

`CameraRig` computes a chase position and a cockpit position (0.5 units ahead of the ship, 0.55 up). While the player is in a `worm` piece the blend eases to 1 over about a quarter of a second; leaving eases out a little faster. At full blend the camera snaps tightly to the cockpit, the FOV widens by 22 degrees, the ship mesh is hidden and a CSS cockpit frame (pillars and dashboard) fades in. An air spin rolls the view with the craft (`player.spin`, weighted by the blend), so a flip in the tube turns the world around you; the cockpit frame stays put, as it would around a real pilot. The chase cam does not roll with a spin.

## Music

Entering muffles the mix to a 380 Hz low-pass with a heavier echo. The filter **sweeps open across the tube**, reaching ~7 kHz at the exit, and a soft rising noise builds. Leaving the zone snaps the filter fully open, so the exit lands as the track opens out. That is why the John B Keane layout puts the wormhole at the end of the final drop and a **jump immediately after it**.

## Rules of thumb

* Don't put a jump inside a tube (the roof is low). Put it right after.
* Keep wall rides and obstacles out of tubes; boosters and orb trails read well.
* 8-10 beats is a good minimum; the John B Keane tube is 40 beats (about 18 s).
