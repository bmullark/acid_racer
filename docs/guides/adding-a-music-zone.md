# Adding a Music Zone

Four or five steps and you're away. We'll add a "flange" zone.

1. **Define it** - add to `ZONES` in `src/sim/zones.js` (`name`, `short` label for the inspector button, a linear-RGB `color` used for track tinting, and a one-line `note`). The inspector button, timeline stripe and track tint appear automatically.
2. **Audio** - in `src/audio/reactiveMix.js`, add a branch where the other zones are handled (low-pass in `updateLowpass`, high-pass in `updateHighpass`, echo in `updateEchoAndLevel`, noise in `updateNoises`). Use `s.zone` and `s.zoneT` (0..1 through the run of pieces sharing the zone). Every parameter goes through `smooth()`.
3. **A new node?** If the effect needs a new node (say a flanger), create it in `buildGraph` (`src/audio/graph.js`), return it with a name, and drive it from the mix.
4. **Scenery** - zone gates are drawn in `src/gfx/decoration.js` (one small function per zone). A closed or shader effect gets its own module like `wormhole.js`.
5. **Camera** - if the zone changes the view, extend `CameraRig` (see the wormhole cockpit).
6. **Tests** - zones have no sim effect, so test the layout side if a layout uses it; verify the sound with the browser smoke checklist (`audio.v` shows live parameter values).
7. **Docs** - the table in `docs/features/music-zones.md`, plus a feature doc if it is as involved as the wormhole.
