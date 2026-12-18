# 031: Calmer tracks that follow the song, the orb shot, and five craft

Status: accepted

## Context

Play-testing the preset tracks showed four problems: too many orbs and obstacles on the road (every instrument hit became an object), corners that were all gentle, a track that only loosely followed the song's structure (every breakdown was the same tunnel), and a tunnel bug (a jump inside a tunnel silenced the song). Collected orbs were only a small boost, and every racer looked like the same arrow.

## Decision

* **Thin the road by kind, not at random.** The rhythm spawner keeps one in `STRIDE` events of each kind, numbered per kind so that lanes (which alternate with the event number) keep alternating; an odd stride is required for that. Breakdowns keep everything, because collecting orbs is what a breakdown is for.
* **Read breakdowns like a producer.** `classifyBreak` uses two cheap features of the stored events (synth notes per bar; hat and percussion hits per bar): arpeggio, airy, or overtake. Each kind gets its own road and its own zone, so the sound treatment (tunnel muffle, echo, wormhole) matches what the music is doing. No new data had to be imported: `npm run regenerate-layouts` rebuilds tracks from `events.json`.
* **Two new geometry pieces, appended to the catalogue** (the share-code order rule): `sharpL`/`sharpR` (a 90 in 40 units) and `leap` (a long, high launch; the `jump` profile became data: `JUMP` and `LEAP_JUMP`). The leap keeps the full climb to the last ramp sample (`lip`) so the launch speed is real; the ordinary jump is untouched.
* **Muffles do not stack.** The air-time dive and the zone filter combine by taking the stronger one, with a floor (380 Hz) that only a crash goes below. Multiplying them put a tunnel jump at about 80 Hz.
* **Orbs are ammunition.** `ship.orbs` counts every collected orb; `WeaponSystem` flies a bolt ahead. The shot rides the existing `fire` relay (`SHOT_IDS`), and, like every online effect, it is applied by the victim only: a receiving client launches the bolt from the shooter's reported position and tests it against its own ship alone.
* **Craft are builders in one file** (`shipDesigns.js`), chosen by `look.design`, each returning where its flames sit.

## Consequences

* The generated tracks of all five library songs changed (their `song.json` layouts are rebuilt); John B Keane's hand layout keeps its length and structure but its 90s are sharp.
* A second shooter-side hit check is deliberately absent online, so a bolt can pass through a rival on the shooter's screen. That is the same trade as every other weapon here (no one's ship is ever moved by someone else's machine).
* The HUD has a fifth box (ORBS); on very narrow phones it wraps with the others.
