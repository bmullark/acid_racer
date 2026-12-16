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

/** Called for each ship the weapon system just tripped on a hazard. */
export function hazardTripped({ ship }, race) {
  race.effects.puff(ship, race.track, 10);
  if (ship === race.player) race.hud.flash('SLICKED!', 1);
}

/**
 * Another racer fired (online). Their cloud is drawn at their ship; if I am in reach the slow applies to me
 * (victims apply it to themselves, so nobody's ship is ever moved by someone else's machine).
 */
export function handleRemoteFire(race, message, shooter) {
  if (!shooter) return;
  const { weapons, player, track, effects, audio } = race;
  const state = { s: message.s, x: message.x, y: shooter.y, vs: shooter.vs, heading: shooter.heading };
  if (weapons.def.effect === 'blast') effects.blast(shooter, track);
  else if (weapons.def.effect === 'pulse') effects.pulse(shooter, track, weapons.def.color);
  audio.sfx.exhaust();
  weapons.applyFrom({ ...state, id: shooter.id }, [player]);
}
