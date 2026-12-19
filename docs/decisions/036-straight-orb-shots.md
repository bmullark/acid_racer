# 036: One orb, one straight shot; F + back for the rear weapon; R only retries

Status: accepted (supersedes the orb shot part of [031](031-calmer-tracks-orb-shots-craft.md))

## Context

Play-testing: `R` restarted the race at any moment and was hit by accident; the orb shot needed 3 orbs on its own key (`E`), followed the road so aiming meant nothing, and did nothing to the obstacles. A bug also left the shot's cooldown set for the rest of the race, so only one orb shot ever fired.

## Decision

* **F is the only fire key.** A tap fires an orb shot; with Down / `S` held (pressed before F, or while F is still down) it fires the track's rear weapon (the pint exhaust, oil slick or shockwave). The tap fires on **release**, so a player who presses F first and Down second gets the rear weapon and does not waste an orb. Touch has ORB and REAR buttons; REAR sends a virtual `RearFire` code so it does not brake.
* **One orb is one shot, and a ship carries 5** (`MAX_ORBS`); shots are `BOLT_COOL` (0.35 sim-seconds) apart, which stays above the server's `FIRE_COOLDOWN_MS` (now 200 ms) up to 200 BPM.
* **The bolt flies straight** (`sim/orbShot.js`). It keeps the world heading of the shooter's nose and moves in track space by its angle to the road's yaw where it is, so where the road bends it drifts across and ends in the wall. Track space keeps it cheap and deterministic, like everything else in `sim/`.
* **It smashes the first obstacle it touches** (gone for the race, `hitT` as a rhythm obstacle uses it) and is spent.
* **Three hits stall.** Each racer counts the bolts that strike them (`ship.boltHits`). Hits one and two are a jolt (a skid, 80% speed for half a second); the third keeps a fifth of their speed and holds them near a standstill for 1.4 s, then the count starts again. Online the victim counts (they apply every effect to themselves, [028](028-live-rooms.md)), and the relay now carries the shooter's heading `h`.
* **R retries only from the results card**, and not in a league (the points are banked) or online.

## Consequences

* A cheap single hit makes rapid fire the way to use the orbs, and the stall the reward for landing three; hard corners protect a leader from shots fired before the bend.
* `BOLT_COST` is gone; `applySlow` takes a reason (`smoke`, `bolt`, `stall`) so the HUD names what hit you.
