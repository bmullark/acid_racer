# Racing

Code: `src/race/` (the loop) over `src/sim/` (the physics). Press **RACE** or `Enter` in the builder.

## Controls

| Input | Action |
|---|---|
| Left / Right (A / D) | Steer |
| Up / Down (W / S) | Throttle / brake |
| `Space` | **Hop** (on the ground). Press again in the air, or hold `Shift`, to spin |
| `F` (tap) | **Orb shot** straight ahead, one orb a shot ([weapons](weapons.md#the-orb-shot)) |
| `F` + Down / `S` | The track's **rear weapon** (pint exhaust, oil slick, shockwave), either key first |
| `R` | Retry, on the results card only (mid-race it was too easy to hit by accident). Not in a league or online |
| `Esc` | Back to the builder |

## Flow

`countdown` -> `racing` -> `finished`. The countdown is **3-2-1-GO, one number per beat**, and the song starts exactly on GO, so the first beat lands with the green light. After you cross the line the song plays on to its end (it stops looping) and the results card appears 1.6 s later; the music stops when you choose what to do next.

## Boosts

| Source | Boost |
|---|---|
| Booster piece | Full, short pad strips in the lane |
| Wall ride / banked corner wall | Passive 0.35 while on the wall, plus full boost from **wall pads** |
| Orb | 0.6 |
| Trick landing | Full |
| Pint | Full for 1 s, then decays; cut at the next "in moderation" |

A boost raises target speed by up to 60% and decays over 2.2 s. It also widens the field of view, extends the exhaust and thins the music (see [Audio](../architecture/audio.md)).

## Jumping

* Jump pieces have a launch ramp, a short gap and a long landing. **The ramp lifts any ship to at least 97% of cruise speed**, so a slow or braking ship still clears the gap.
* **Hop** (`Space`) launches you up; use it to clear gauntlet boxes or to stretch a jump.
* **Tricks:** in the air, press `Space` again (or hold `Shift`) to spin. Let go and the rotation finishes by itself. Land aligned after at least one spin for a boost; land mid-rotation and it is a crash.
* A hop's `Space` press does not count as the trick press, so a single tap never starts a spin.

## Crashing and respawning

Hitting an obstacle, a bad landing or colliding hard costs speed, dips the music and shakes the camera. Falling off the track respawns you at the start of the last piece you drove on (the piece *before* a jump, so you get a run-up) at 90% of cruise.

## Rivals

Three AI pilots (NEON, VOLT, CHROME) with slightly different skill. They hold the throttle like you and boost every beat (standing in for the orbs only you can collect), rubber-band toward you, dodge obstacles, ride walls, and spin in the air. Their proximity drives the engine voices and the tension tone; being chased sounds worse than chasing.

## Sound

**SOUND** on the landing page has three volumes, saved in the browser: **MUSIC** (the race and the radio), **EFFECTS** (every racing sound) and **BOOST & WIND** (the boost sound and the rush of speed, which sit inside the effects). The boost starts at half. `src/app/soundSettings.js`; the graph is in `src/audio/graph.js`.

## HUD

Position, pints collected, song progress with a dot per ship, time, speed, boost bar, a callout for the next special piece, messages (BOOST!, CRASH!, DRINK!, IN MODERATION), and the ACID FM card naming the song, which links to it on SoundCloud ([the radio](menu-and-leagues.md#the-radio)). Inside a wormhole a cockpit frame fades in.

## Code map

| File | Role |
|---|---|
| `race.js` | The state machine and fixed-step loop |
| `playerInput.js` | Keys to ship input, including the hop/spin latch |
| `playerEvents.js` | Sim events to sound, HUD, shake, particles |
| `audioState.js` | Game state to the shape `ReactiveMix` wants |
| `cameraRig.js` | Chase and cockpit camera |
| `hud.js`, `effects.js`, `rivals.js`, `moderationCues.js` | One concern each |


## Newer controls

`Shift` / `Z` on the ground while steering: **drift** (release for a boost; see [Drift and pump](drift-and-pump.md)). `Space` on a pump track: **pump** on the crests. `F`: an orb shot; `F` with Down: the rear weapon. `Esc`: leave the race (to the menu, builder or room).

On phones and tablets the same controls are on-screen buttons: see [Touch controls](touch-controls.md).
