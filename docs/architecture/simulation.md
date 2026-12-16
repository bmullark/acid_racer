# Simulation

Everything here lives in `src/sim/` and has no browser dependencies. It runs under `node --test`.

## Tempo sync: one beat = 10 units

The central idea. `BEAT_UNITS = 10` and cruise speed `V0 = 20` units per sim-second at 120 BPM, so a ship at cruise covers **10 units per beat**. Every piece length is a multiple of 10 (`pieces.js`), so a piece always lasts a whole number of beats.

The race advances the sim by `dt * (bpm / 120)`. A track is therefore geometrically identical at any tempo, and "beat 144 of the song" is always about `s = 2 + 144 * 10` along the track (`beatToTrackS`).

Boosts make you arrive early; crashes make you late. Pints sit at the *nominal* position, so they drift against the song if you drive very differently from cruise.

## The track (`track.js`)

A `Track` is built from a list of pieces `{ type, zone, items }` and sampled every `STEP = 2` units. Per-sample arrays hold:

| Array | Meaning |
|---|---|
| `px, py, pz, yaw` | The centre line in world space (integrated from curvature and slope) |
| `slope, curv, bank` | Longitudinal slope, curvature, and bank angle (bank = blurred curvature x 12.5, clamped to +-0.3) |
| `pipeL, pipeR` | Wall amount per side (0..1). Wall rides set both; banked corners set the outside only |
| `halfWL, halfWR` | Road half-width per side (8 + 12 x wall amount) |
| `solid, rails, pad, ramp, zone, pieceOf` | Flags and indices |

`track.sample(s, out)` interpolates these into an object. **The default `out` is a single shared object**; pass `makeSample()` if you hold two samples at once.

The surface height at lateral offset `x` is `y + x * bank + wallHeight(x, wallAmount)`, where `wallHeight` (in `crossSection.js`) is flat within `PIPE_FLAT = 3` of the centre and curves up quadratically beyond it.

### Construction is split into steps

`layoutPieces` (per-piece slopes, flags, obstacles, pickups) -> `deriveCrossSection` (blur curvature, derive bank/walls/widths) -> `integrateCentreLine` (walk the arrays into world coordinates). Each is a short method; read them in that order.

### Pieces

| Kind | Pieces | Notes |
|---|---|---|
| `road` | straight, short, left/right 45, left/right 90, hill up/down | Turns bend the line; hills rescale to land exactly on `rise` |
| `jump` | jump (80 units) | Ramp 0-24, gap 24-48 (not solid), long landing 48-80. Nets to level ground |
| `pad` | booster | Boost strips in the middle of the lane |
| `pipe` | wall ride | Both walls rise; riding the wall gives a passive boost |
| `obst` | gauntlet | Three boxes (3.5 high) to dodge or hop |

### Bobsleigh corners

`markWalls` gives every turn piece a raised wall on the **outside only** (`CORNER_WALL = 0.85`), eased in and out over the first and last 30% of the piece. A left turn (positive curvature) walls the right side; a right turn walls the left. The ship's centrifugal term pushes it outward, so it naturally rides up the wall, which earns a wall boost.

## The ship (`ship.js`)

`Ship.step(dt, input, track)` is a short orchestration of named methods:

1. `driveForward` - target speed from input, boost, slope; the **ramp is a launch strip** that raises the minimum speed to 97% of cruise so nobody drops into the gap.
2. `driveSideways` - steering, plus bank/wall gravity and centrifugal force.
3. `moveVertically` - **hop**, gravity, gluing to crests, landing, and air tricks.
4. `hitRailsAndWalls` - rail bounce (per-side limits) and wall riding.
5. `touchPads`, then `hitObstacles` and `collectPickups` (`shipInteractions.js`).
6. `tickTimers`, `checkFallAndFinish`, `updateAttitude`.

Constants (`GRAVITY = 9` floaty, `HOVER = 1.2`, `HOP_VY = 7.5`) live in `constants.js`.

### Hop and obstacles

A hop launches at `HOP_VY` (about 1.7 s of air). Obstacles are `OBSTACLE_HEIGHT = 3.5` tall and only hurt when the ship's centre is below that height, so a mid-hop ship clears them for about 17 units of travel.

### Tricks (`tricks.js`)

Hold to spin (after 0.15 s of air). Release and the rotation finishes on its own. Land aligned with at least 5 rad of spin for a boost; otherwise it is a crash.

### Respawn

Falling out of the world respawns at the start of the last piece you drove on, **backed up one piece if that was a jump**, at 90% of cruise speed.

## Pickups (`trackPickups.js`)

| Kind | Source | Effect |
|---|---|---|
| `orb` | A piece with `items: 'orbs'` | Small boost (0.6) |
| `wallpad` | Added to every wall ride and banked corner | Full boost |
| `pint` | One per `drink` cue in the song | Player only. Full boost for 1 s (`pintHold`), then decay; the race cuts it at the next `moderation` cue |

A pickup has a height `h` above the surface, so pints can float in a jump gap. Each ship has its own `got` set of collected ids; the renderer hides what the player has collected.

## AI (`aiDriver.js`)

Produces the same inputs as a player: picks the free lane furthest from obstacles, centres for jumps and pads, rides the outer wall of corners and wall rides when skilled, spins in the air, and rubber-bands toward the player (up to +16% when behind, -10% when ahead). AI ignores pints.

## Collisions (`collisions.js`)

Ship-vs-ship is a capsule test in track space: a lateral shove, a small speed transfer, and a `bump` event.
