# Adding a Weapon

Weapons are data ([decision 012](../decisions/012-weapons.md)). So it's either a few lines, if the effect already exists, or a bit of proper work if it doesn't.

## A new entry with an existing effect

Add to `WEAPONS` in `src/sim/weapons.js` (append to the end; the order is part of the share-code format):

```js
foghorn: { name: 'FOGHORN', effect: 'pulse', cost: 2, range: 50, slow: 0.7, seconds: 1.5, color: [1, 0.9, 0.3], note: 'A short, wide blast of noise.' },
```

The builder's weapon select, the HUD pips, the cost control and the share code pick it up automatically. Add it to the id list in `test/share.test.mjs` (`WEAPON_IDS`), and a test in `test/gameplay.test.mjs` if its numbers matter.

## A new kind of effect

1. **Rules** - add the branch in `WeaponSystem.fire` (`src/sim/weaponSystem.js`) and, if it chooses victims by position, in `reaches`. Keep it pure: no DOM, no three.js, no `Math.random`.
2. **Presentation** - add a particle or smoke effect to `src/race/effects.js` and a case in `fireWeapon` (`src/race/weaponEvents.js`). Sounds go in `src/audio/soundEffects.js` (a one-shot method; gameplay code calls `audio.sfx.x()`).
3. **Hazards** - if it leaves something on the track, store it in `WeaponSystem.hazards` and draw it in `src/gfx/hazardMeshes.js`.
4. **Tests** - in `test/gameplay.test.mjs`: who is hit, who is spared, what the charge does.
5. **Docs** - the table in `docs/features/weapons.md`.
6. `npm run check`.

## Rules to keep

* Slowing goes through `Ship.applySlow(mul, seconds)`; never set a ship's speed directly from a weapon.
* A weapon never moves another ship. Online, victims apply effects to themselves ([016](../decisions/016-multiplayer-model.md)).
