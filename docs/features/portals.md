# Pills

Small, off to one side, and well worth the bother of hitting (the code calls them portals, from an earlier design). Each is a thick pressed tablet with an imprint on both faces, rocking slowly with a glow behind it, in its own off-centre lane (a different one per piece). You have to **aim**: the pickup window is 1.7 units either side (`PORTAL_REACH_X`), against 8 units of road each side.

| Pill | Imprint | Lasts | Extra speed | You shout |
|---|---|---|---|---|
| **Cherry** (pink) | two cherries | 1.6 s | +35% | YUUUPPP |
| **Mitsi** (white) | three diamonds | 2.5 s | +55% | YUUPPAAAHHHHH |
| **Ghost** (blue) | a bedsheet ghost | 3.4 s | +75% | YUUPPP OUVIHHHH |

The numbers are `WARPS` in `src/sim/constants.js`, the words `PILL_SHOUT` in `src/race/playerEvents.js`. The shout stays up for 2.6 s, and boosts, orbs and tricks on the way don't replace it; a crash, another pill or the finish does (`src/race/hudMessage.js`). While one lasts:

* full boost, plus the extra speed;
* **invincible**: you smash through obstacles, and any smoke slow is shaken off;
* the **wormhole light tube** wraps around the camera (`gfx/warpTunnel.js`), the FOV widens and the camera rumbles, and a streak flashes across the screen;
* the music takes the **wormhole treatment** (the low-pass sweeps open from muffled to full).

Taking a weaker pill during a stronger one renews the stronger one.

Nothing is teleported: you stay on the track, just much faster. Rivals trigger them too, and get the same burst.

## Placing them

* Put one where a good line leads to it: just after a corner exit, at the start of a straight, past a gauntlet. A portal in the middle of a straight is easy; one beside a wall ride is a decision.
* The lane comes from the piece index, so two portals on neighbouring pieces zig-zag.
* A portal and an orb trail can't share a piece (one item per piece).
* A new pill needs an imprint and a size in `gfx/portalMeshes.js`, a colour in `HEX.pill`, a strength in `WARPS`, a shout, and an `ITEMS` entry with a `portal` field (append to `ITEMS`).

## In the shipped tracks

**Kilkee** (Double Dropping Yokes) has 9, **Enniscrone** (*is drowsey*) 12 and **Strandhill** (*is flying*) 13, about one every 55 beats, going round cherry, mitsi, ghost. `tools/lib/songItems.mjs` places them on the generated track, so regenerating keeps them: one to a stretch, on a straight, just before a drop's booster where it can. It keeps them clear of launches both ways: a warp into a leap overshoots the landing, and a racer coming off a leap sails over whatever is in the next 300 units. The two before Double Dropping Yokes' back-to-back drops (2:12 and 2:35) are placed by hand in `tools/layouts/double-dropping-yokes.mjs`.

## How it works

`collectPickups` calls `Ship.enterPortal(style)`, which sets `warp`, invulnerability and full boost and emits a `warp` event; `tickTimers` counts it down and emits `warpEnd`. `Ship.warpLevel` (0..1, easing in and out) drives the tunnel opacity, the FOV and the camera shake. `race/audioState.js` reports zone `worm` while `warp > 0`.
