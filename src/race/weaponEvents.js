import { BOLT_COST } from '../sim/constants.js';
import { BOLT_ID } from '../sim/weapons.js';

/**
 * The player pressing FIRE: check the charge, apply the weapon through the
 * WeaponSystem, then give it a sound, particles and a HUD callout.
 * `race` supplies { weapons, player, ships, track, audio, hud, camera, effects }.
 */
export function fireWeapon(race) {
  const { weapons, player, ships, track, audio, hud, camera, effects } = race;
  const def = weapons.def;
  if (!weapons.canFire(player)) {
    if (!player.finished && player.charge < def.cost) hud.flash(`${Math.ceil(def.cost - player.charge)} MORE 🍺 TO FIRE`, 0.9);
    return;
  }
  const victims = weapons.fire(player, ships);
  audio.sfx.exhaust();
  camera.kick(0.45);
  if (def.effect === 'blast') effects.blast(player, track);
  else if (def.effect === 'pulse') effects.pulse(player, track, def.color);
  else effects.burst(player, track, def.color, 14);
  const outcome = def.effect === 'drop' ? 'DROPPED' : victims.length ? `${victims.length} HIT` : 'MISSED';
  hud.flash(`${def.name}! ${outcome}`, 1.3);
  race.online?.onLocalFire(def.id);
}

/** The player pressing ORB: spend 3 orbs on a bolt that flies ahead and slows the first racer it reaches. */
export function fireBolt(race) {
  const { weapons, player, audio, hud, camera } = race;
  if (!weapons.canFireBolt(player)) {
    if (!player.finished && player.orbs < BOLT_COST) hud.flash(`${BOLT_COST - player.orbs} MORE ORBS TO FIRE`, 0.9);
    return;
  }
  weapons.fireBolt(player);
  audio.sfx.exhaust();
  camera.kick(0.25);
  hud.flash('ORB SHOT!', 0.9);
  race.online?.onLocalFire(BOLT_ID);
}

/** Called for each ship the weapon system just tripped on a hazard. */
export function hazardTripped({ ship }, race) {
  race.effects.puff(ship, race.track, 10);
  if (ship === race.player) race.hud.flash('SLICKED!', 1);
}

/** A bolt hit a ship. */
export function boltHit({ ship }, race) {
  race.effects.puff(ship, race.track, 8);
  if (ship === race.player) race.hud.flash('ORB SHOT!', 1);
}

/**
 * Another racer fired (online). Their cloud is drawn at their ship; if I am in reach the slow applies to me
 * (victims apply it to themselves, so nobody's ship is ever moved by someone else's machine).
 */
export function handleRemoteFire(race, message, shooter) {
  if (!shooter) return;
  const { weapons, player, track, effects, audio } = race;
  if (message.weapon === BOLT_ID) { weapons.launchBolt({ s: message.s, x: message.x, vs: shooter.vs, id: shooter.id }); audio.sfx.exhaust(); return; }
  const state = { s: message.s, x: message.x, y: shooter.y, vs: shooter.vs, heading: shooter.heading };
  if (weapons.def.effect === 'blast') effects.blast(shooter, track);
  else if (weapons.def.effect === 'pulse') effects.pulse(shooter, track, weapons.def.color);
  audio.sfx.exhaust();
  weapons.applyFrom({ ...state, id: shooter.id }, [player]);
}
