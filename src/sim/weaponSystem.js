import { resolveWeapon, SLICK_LIFETIME, SLICK_ARM_TIME } from './weapons.js';

/**
 * The race's weapon rules: who can fire, who gets hit, and the hazards left lying
 * about. Pure simulation (no DOM, no three.js); the race layer renders `hazards`
 * and plays the sounds for the events returned.
 *
 * Both fire() and update() return { type, ... } events for the race to present.
 */
export class WeaponSystem {
  constructor(spec) {
    this.def = resolveWeapon(spec);
    this.hazards = [];                  // { s, x, radius, age, owner }
  }

  canFire(ship) { return !ship.finished && ship.fireCool <= 0 && ship.charge >= this.def.cost; }

  /** Spend the charge and apply the weapon. Returns the victims. */
  fire(shooter, ships) {
    const d = this.def;
    shooter.charge -= d.cost;
    shooter.fireCool = 0.5;
    const victims = [];
    if (d.effect === 'drop') {
      this.hazards.push({ s: shooter.s - 4, x: shooter.x, radius: d.radius, age: 0, owner: shooter, power: shooter.stats.weapon });
      return victims;
    }
    for (const ship of ships) {
      if (ship === shooter || ship.finished || !this.reaches(d, shooter, ship)) continue;
      ship.applySlow(d.slow, d.seconds * shooter.stats.weapon);
      victims.push(ship);
    }
    return victims;
  }

  /**
   * Someone else's shot arrives (online): apply it to `ships` (just me) if I am in its reach. The shooter
   * is only a position `{ s, x }` here; their charge and cooldown are their own business. Returns the victims.
   */
  applyFrom(shooter, ships) {
    const d = this.def;
    if (d.effect === 'drop') {
      this.hazards.push({ s: shooter.s - 4, x: shooter.x, radius: d.radius, age: 0, owner: shooter, power: 1 });
      return [];
    }
    const victims = [];
    for (const ship of ships) {
      if (ship === shooter || ship.finished || !this.reaches(d, shooter, ship)) continue;
      ship.applySlow(d.slow, d.seconds);
      victims.push(ship);
    }
    return victims;
  }

  /** Blast: a widening cone behind. Pulse: a window either side. */
  reaches(d, shooter, ship) {
    const gap = shooter.s - ship.s;                       // > 0: ship is behind the shooter
    if (d.effect === 'blast') return gap > 0 && gap < d.range && Math.abs(ship.x - shooter.x) < 5 + gap * 0.18;
    return Math.abs(gap) < d.range && Math.abs(ship.x - shooter.x) < 12;
  }

  /** Age hazards and trip them. Returns [{ ship, hazard }] for each ship caught. */
  update(dt, ships) {
    const caught = [];
    for (const h of this.hazards) {
      h.age += dt;
      for (const ship of ships) {
        if (h.dead || ship.finished || (ship === h.owner && h.age < SLICK_ARM_TIME)) continue;
        if (Math.abs(ship.s - h.s) < h.radius && Math.abs(ship.x - h.x) < h.radius && ship.grounded) {
          ship.applySlow(this.def.slow, this.def.seconds * (h.power ?? 1));
          ship.vx += (ship.x >= h.x ? 1 : -1) * 8;        // a little skid
          h.dead = true;
          caught.push({ ship, hazard: h });
        }
      }
    }
    this.hazards = this.hazards.filter((h) => !h.dead && h.age < SLICK_LIFETIME);
    return caught;
  }

  clear() { this.hazards = []; }
}
