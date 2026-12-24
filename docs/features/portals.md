# Portals

Small, off to one side, and well worth the bother of hitting. Place a **Ghost Portal** (a bobbing blue ghost) or a **Tablet Portal** (a white pill with three red diamonds) on any piece from the inspector's ITEMS row. Each sits in its own off-centre lane (a different one per piece) and is small, with a spinning halo: you have to **aim** at it. The pickup window is 1.7 units either side (`PORTAL_REACH_X`), against 8 units of road each side.

Hit one and you get the **warp**, in the spirit of the mask in Crash Team Racing:

* **2.5 seconds** (`WARP_SECONDS`) of full boost plus 55% extra speed (`WARP_BOOST`);
* **invincible**: obstacles don't crash you for the whole warp, and any smoke slow is shaken off;
* the **wormhole light tube** wraps around the camera (`gfx/warpTunnel.js`), the FOV widens and the camera rumbles, and a streak flashes across the screen;
* the music takes the **wormhole treatment** for the duration (the low-pass sweeps open from muffled to full).

Nothing is teleported: you stay on the track, just much faster. Rivals trigger portals too, and get the same burst.

## Placing them

* Put one where a good line leads to it: just after a corner exit, at the start of a straight, past a gauntlet. A portal in the middle of a straight is easy; one beside a wall ride is a decision.
* The lane comes from the piece index, so two portals on neighbouring pieces zig-zag.
* A portal and an orb trail can't share a piece (one item per piece).
* Both shapes behave identically. A new style is a builder in `gfx/portalMeshes.js` plus an `ITEMS` entry with a `portal` field (append to `ITEMS`).

## In the shipped tracks

**Double Dropping Yokes** has one of each: the ghost just before the drop at 2:12, the tablet just before the next one at 2:35. They're added to the generated track in `tools/layouts/double-dropping-yokes.mjs`, so regenerating keeps them.

## How it works

`collectPickups` calls `Ship.enterPortal()`, which sets `warp`, invulnerability and full boost and emits a `warp` event; `tickTimers` counts it down and emits `warpEnd`. `Ship.warpLevel` (0..1, easing in and out) drives the tunnel opacity, the FOV and the camera shake. `race/audioState.js` reports zone `worm` while `warp > 0`.
