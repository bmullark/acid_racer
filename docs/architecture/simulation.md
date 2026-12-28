# Simulation

The rules of the race, and nothing but. Everything here lives in `src/sim/` and has no browser dependencies. It runs under `node --test`.

## Tempo sync: one beat of the song = 15.5 units

`BEAT_UNITS = 10` and cruise speed `V0 = 20` units per sim-second at 120 BPM, so a ship at cruise covers **10 units per beat**. Every piece length is a multiple of 10 (`pieces.js`).

Nobody races at cruise, though. A racer holding the throttle and boosting goes about `RACE_PACE = 1.55` times as fast, so the song is laid along the track at **`UNITS_PER_BEAT = 15.5` units per beat** ([decision 034](../decisions/034-race-pace.md), [042](../decisions/042-song-sync.md)). Convert with `sim/tempo.js` (`unitsToSeconds`, `secondsToUnits`, `unitsToBeats`); never with a bare 10.

The race advances the sim by `dt * (bpm / 120)`. A track is therefore geometrically identical at any tempo, and "beat 144 of the song" is always about `s = 2 + 144 * 15.5` along the track (`beatToTrackS`).

Racing harder than that makes you arrive early. Falling behind (a crash, a slow start) is caught up by the **song pull** (`songPull` in `tempo.js`): more than `SONG_PULL_SLACK` (1) beat behind `beatToTrackS(songBeat)`, the player's speed multiplier grows, up to `+SONG_PULL_MAX` (20%) at 7 beats behind. On time or ahead there is no pull, so a fast racer is never held back. The race applies it to the player's input (`speedMul`), so the sim stays pure and a recorded input still replays. Pints sit at the *nominal* position, so they drift against the song if you drive very differently from race pace. Rhythm orbs don't: they are placed ahead of you from your actual speed (`rhythm.js`).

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
| `road` (steep) | steep up / down | 30 units of rise over 60 (peak slope ~0.75, a hill is ~0.45). Uphill slows, downhill speeds you up |
| `road` (sweep) | sweep left / right | 90 degrees over 120 units with `bankGain: 30`: a long, strongly banked bend that keeps the outside wall |
| `loop` | loop / loop (L) | A full vertical circle, see below |

### Loops (`loop.js`)

A loop is a circle in the plane of travel (80 units long, ~25 high) that **drifts 26 units sideways** (`LOOP_DRIFT`) while it goes round, so the exit lands beside the entry instead of on it. `integrateCentreLine` walks it from a per-sample angle (`loopMid`) instead of from `slope`.

Ships still live in `(s, x, y)`; the loop is made to fit that:

* Each sample stores the road's *normal* as `nF` (forward part) and `nY` (up part): `(0, 1)` on flat road, `(0, -1)` at the top. `loopAngle(S)` recovers the angle, and `sample()` also reports `loop` (0/1).
* Inside a loop `Ship.rideLoop` glues the ship to the road (no gravity, no hop, so it cannot fall off) and keeps speed above `LOOP_MIN_SPEED` of cruise, like the jump ramp. Speed above the target only bleeds off slowly (`LOOP_COAST`) and boost pads (`LOOP_PADS`) are built in, so you come out faster than you went in.
* Only the driver moves the craft sideways in a loop: no slope or cornering force, and more steering (`LOOP_STEER`). `pitch`, `roll` and `heading` are the road's frame there; the craft's own yaw and lean inside it are `slip` and `tilt` (`attitude.js`).
* `track.worldPos` leans the ship forward/back by `HOVER * nF` inside a loop, so it sits on the road's surface.
* The renderer stands rails along the normal; the camera rig rides the road's own frame (`cam.up` follows the normal). The shadow is hidden and no pillars are drawn through the loop.

Banking: `deriveCrossSection` blurs `raw.bankCurv` (curvature times the piece's `bankGain`, default `BANK_GAIN = 12.5`) and clamps to `BANK_MAX`.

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

A hop launches at `HOP_VY` (about 1.7 s of air). Obstacles are `OBSTACLE_HEIGHT = 3.5` tall and only hurt when the ship's centre is below that height, so a mid-hop ship clears them for about 17 units of travel. With more than `SMASH_BOOST` of boost, or on a pill, the ship breaks them instead (`smash` event).

### Gaps (`fence.js`)

A fence raised mid-race also adds a hole to `track.gaps` (`{ from, to, left, right }`). `Track.inGap(s, x)` is checked for the player only: over a gap there is no floor, so the ship falls until the far side, and respawns if it sinks past `GAP_FALL`. `S.solid` stays 1 there, so the rails still hold.

### Tricks (`tricks.js`)

Hold to spin (after 0.15 s of air). Release and the rotation finishes on its own. Land aligned with at least 5 rad of spin for a boost; otherwise it is a crash.

### Respawn

Falling out of the world respawns at the start of the last piece you drove on, **backed up one piece if that was a jump**, at 90% of cruise speed.

## Pickups (`trackPickups.js`)

| Kind | Source | Effect |
|---|---|---|
| `orb` | A piece with `items: 'orbs'`, or a surf line (`surfLine.js`) along a run of banks | Small boost (0.6). Those of a surf line are the player's only |
| `wallpad` | Added to every wall ride and banked corner | Full boost |
| `pint` | One per `drink` cue in the song, or a piece with `items: 'pint'` | Player only. Full boost for 1 s (`pintHold`), then decay; the race cuts it at the next `moderation` cue. Also +1 `charge` for the weapon |
| `tap` / `note` | Spawned mid-race by the rhythm layer (`RhythmSpawner`) | Player only (`playerOnly`). Boosts of 0.4 / 0.5. Added with `Track.addPickup`, which keeps `pickups` sorted and ids unique |
| `portal` | A piece with `items: 'cherry'`, `'tablet'` or `'ghost'` | Small and off-centre (`PORTAL_REACH_X`). Starts the warp: full boost, extra speed and invincibility (`Ship.warp`), as strong as `WARPS` says for that pill. Emits `warp` / `warpEnd` events |

A pickup has a height `h` above the surface, so pints can float in a jump gap. Each ship has its own `got` set of collected ids; the renderer hides what the player has collected.

## AI (`aiDriver.js`)

Produces the same inputs as a player: picks the free lane furthest from obstacles, centres for jumps and pads, rides the outer wall of corners and wall rides when skilled, spins in the air, and rubber-bands toward the player (up to +16% when behind, -10% when ahead). AI ignores pints.

## Collisions (`collisions.js`)

Ship-vs-ship is a capsule test in track space: a lateral shove, a small speed transfer, and a `bump` event.


## Weapons (`weapons.js`, `weaponSystem.js`)

`WEAPONS` is a table of plain data (`effect: 'blast' | 'drop' | 'pulse'`, `cost`, `range` / `radius`, `slow`, `seconds`, `color`). `WeaponSystem` applies one: `canFire(ship)` (enough `charge`, not cooling down), `fire(shooter, ships)` (spend the charge, slow the victims, or drop a hazard) and `update(dt, ships)` (age hazards, trip ships). Slowing goes through `Ship.applySlow(mul, seconds)`, which multiplies the target speed and eases back to full. See [Weapons](../features/weapons.md).


## The rhythm spawner (`rhythm.js`)

Pure: given the song's `events`, the song position in beats and the player, it returns what to spawn now and where. `s = player.s + max(vs, 0.6 V0) * 0.5 * (event beat - song beat)` (one beat is half a sim second), so each object reaches the player on its beat. It skips spots that are not plain solid road (jump gaps, ramps, loops), and leaves surf lines clear. It resets when the song loops. See [Rhythm layer](../features/rhythm.md) and [decision 018](../decisions/018-rhythm-spawner.md).
