# Racing

Hold the throttle, mind the walls, and don't let go of a drift too early. The rest is detail, and here it is.

Code: `src/race/` (the loop) over `src/sim/` (the physics). Press **RACE** or `Enter` in the builder.

## Controls

| Input | Action |
|---|---|
| Left / Right (A / D) | Steer |
| Up / Down (W / S) | Throttle / brake |
| `Space` | **Hop** (on the ground). Press again in the air, or press and hold `Shift` there, to spin |
| `F` (tap) | **Orb shot** straight ahead, one orb a shot ([weapons](weapons.md#the-orb-shot)) |
| `F` + Down / `S` | The track's **rear weapon** (pint exhaust, oil slick, shockwave), either key first |
| `R` | Retry, on the results card only (mid-race it was too easy to hit by accident). Not in a league or online |
| `Shift` / `Z` | Drift while steering on the ground; let go for a boost ([drift and pump](drift-and-pump.md)). `Shift` pressed in the air spins |
| `Space` on a pump track | Pump, on the crests |
| `Esc` | Leave the race: back to the menu, the builder or the room |

## Flow

`intro` -> `countdown` -> `racing` -> `finished` (`race/raceStart.js`).

* **Intro** (`race/flyover.js`): a new race opens with a 5.5 s aerial look at the whole circuit, fog cleared, then the camera swoops down onto the chase camera behind you on the grid. Any key or tap skips it. Not on a retry (R), and not online, where the start instant is the server's.
* **Countdown:** **3-2-1-GO, a number every two beats** (about a second each), and the song starts exactly on GO, so the first beat lands with the green light.
* **Finish:** the finish line is where the song's outro starts (generated tracks end there; `finishBeat` in `song.json`). Cross it more than 2 bars early, or after the song has gone round, and the music crossfades to the outro (`AudioEngine.skipTo`, keeping the place in the bar). The song then plays out to its end under the results, which appear 1.6 s later; the music stops when you choose what to do next.
* **Keeping in step:** fall behind the song and the song pull speeds you up a little until you catch up ([simulation](../architecture/simulation.md#tempo-sync-one-beat-of-the-song--155-units)).

## Boosts

| Source | Boost |
|---|---|
| Booster piece | Full, short pad strips in the lane |
| Wall ride / banked corner wall | Passive 0.35 while on the wall, plus full boost from **wall pads** |
| Orb | 0.6 |
| Trick landing | Full; each spin past the first in one air holds it at full for 0.6 s more (`TRICK_HOLD_PER_SPIN`) before it decays |
| Pint | Full for 1 s, then decays; cut at the next "in moderation" |

A boost raises target speed by up to 60% and decays over 2.2 s. It also widens the field of view, extends the exhaust and thins the music (see [Audio](../architecture/audio.md)).

**Boost smashes.** With more than a quarter of the bar full (`SMASH_BOOST`), or on a pill, you go straight through fences and gauntlet boxes and keep your speed.

## Jumping

* Jump pieces have a launch ramp, a short gap and a long landing. **The ramp lifts any ship to at least 97% of cruise speed**, so a slow or braking ship still clears the gap.
* **Hop** (`Space`) launches you up; use it to clear gauntlet boxes or to stretch a jump.
* **Tricks:** in the air, press `Space` again (or press and hold `Shift`) to spin. Let go and the rotation finishes by itself. Land aligned after at least one spin for a boost; land mid-rotation and it is a crash.
* A hop's `Space` press does not count as the trick press, so a single tap never starts a spin.

## Crashing and respawning

Hitting an obstacle without a boost, a bad landing or colliding hard costs speed, dips the music and shakes the camera. Falling off the track respawns you at the start of the last piece you drove on (the piece *before* a jump, so you get a run-up) at 90% of cruise.

## Rivals

The four racers you didn't pick, each with their own stats ([the racers](menu-and-leagues.md#the-racers)). They hold the throttle like you and boost every beat (standing in for the orbs only you can collect), rubber-band toward you, dodge obstacles, ride walls, and spin in the air. Their proximity drives the engine voices and the tension tone; being chased sounds worse than chasing.

## Sound

**SOUND** on the landing page has three volumes, saved in the browser: **MUSIC** (the race and the radio), **EFFECTS** (every racing sound) and **BOOST & WIND** (the boost sound and the rush of speed, which sit inside the effects). The boost starts at half. `src/app/soundSettings.js`; the graph is in `src/audio/graph.js`.

## HUD

Position, pints collected, song progress with a dot per ship, time, speed, boost bar, a callout for the next special piece, messages (BOOST!, CRASH!, DRINK!, IN MODERATION), and the ACID FM card naming the song, which links to it on SoundCloud ([the radio](menu-and-leagues.md#the-radio)). Inside a wormhole a cockpit frame fades in.

## Surf lines

Runs of banks (corners and wall rides) with 60 units or more of them get a curving line of orbs, up the outside of each corner and down between them (`src/sim/surfLine.js`). Banks on the same side ride like a wave; an S-bend swings you from one wall to the other. The orbs' sound climbs and falls as you do. A line is at most 200 units long, and 300 units of road go by before the next.

## In the air over a bend

The track holds you in a bend even when you're off the ground. The craft leans to the inside as if the bank carried on up (`airLean` in `src/sim/attitude.js`), and a ribbon of light under it shows the wall it is riding (`src/gfx/barrierGlow.js`). Looks only: it steers as before.

## Code map

| File | Role |
|---|---|
| `race.js` | The state machine and fixed-step loop |
| `playerInput.js` | Keys to ship input, including the hop/spin latch |
| `playerEvents.js` | Sim events to sound, HUD, shake, particles |
| `audioState.js` | Game state to the shape `ReactiveMix` wants |
| `cameraRig.js` | Chase and cockpit camera |
| `hud.js`, `effects.js`, `rivals.js`, `moderationCues.js` | One concern each |


On phones and tablets the same controls are on-screen buttons: see [Touch controls](touch-controls.md).
