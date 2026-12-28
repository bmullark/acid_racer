import { BOLT_ID } from '../sim/weapons.js';
import { COLORS } from '../gfx/palette.js';
import { IMPORTANT } from './hudMessage.js';

/**
 * The player pressing F + BACK (the rear weapon): check the charge, apply the weapon through the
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

/** The player tapping F: one orb, one bolt, straight out of the nose. */
export function fireBolt(race) {
  const { weapons, player, track, audio, hud, camera } = race;
  if (!weapons.canFireBolt(player)) {
    if (!player.finished && player.orbs < 1) hud.flash('NO ORBS · COLLECT SOME TO FIRE', 0.9);
    return;
  }
  weapons.fireBolt(player, track);
  audio.sfx.laser();
  camera.kick(0.2);
  race.online?.onLocalFire(BOLT_ID);
}

/** Called for each ship the weapon system just tripped on a hazard. */
export function hazardTripped({ ship }, race) {
  race.effects.puff(ship, race.track, 10);
  if (ship === race.player) race.hud.flash('SLICKED!', 1, IMPORTANT);
}

/** An obstacle breaks up: splinters all along it (a fence is as wide as the road). */
export function smashBurst(o, { effects, track }) {
  const pieces = o.kind === 'hurdle' ? 5 : 1;
  for (let k = 0; k < pieces; k++) {
    const x = o.x + (pieces > 1 ? o.reach * ((2 * k) / (pieces - 1) - 1) : 0);
    effects.burst({ s: o.s, x, y: track.height(track.sample(o.s), x) + 1.5 }, track, k % 2 ? COLORS.rail : COLORS.smash, pieces > 1 ? 10 : 20);
  }
}

/**
 * A bolt struck a racer (the player's HUD message comes from its 'slowed' event) or smashed an obstacle.
 * Contact sounds like a crash, when the player is in it: their shot, or them being hit.
 */
export function boltEvent(e, race) {
  const { effects, track, hud, player, audio } = race;
  const mine = e.bolt.owner === player;
  if (e.type === 'smash') {
    smashBurst(e.obstacle, race);
    if (mine) audio.sfx.crash(1);
    return;
  }
  if (mine || e.ship === player) audio.sfx.crash(1);
  effects.puff(e.ship, track, e.stalled ? 16 : 6);
  if (e.bolt.owner === player) hud.flash(e.stalled ? `${e.ship.name} STALLED!` : 'HIT!', e.stalled ? 1.2 : 0.6);
}

/**
 * Another racer fired (online). Their cloud is drawn at their ship; if I am in reach the slow applies to me
 * (victims apply it to themselves, so nobody's ship is ever moved by someone else's machine).
 */
export function handleRemoteFire(race, message, shooter) {
  if (!shooter) return;
  const { weapons, player, track, effects, audio } = race;
  if (message.weapon === BOLT_ID) { weapons.launchBolt({ s: message.s, x: message.x, vs: shooter.vs, heading: message.h ?? shooter.heading, id: shooter.id }, track); audio.sfx.laser(0.5); return; }
  const state = { s: message.s, x: message.x, y: shooter.y, vs: shooter.vs, heading: shooter.heading };
  if (weapons.def.effect === 'blast') effects.blast(shooter, track);
  else if (weapons.def.effect === 'pulse') effects.pulse(shooter, track, weapons.def.color);
  audio.sfx.exhaust();
  weapons.applyFrom({ ...state, id: shooter.id }, [player]);
}
