const ENGINE_COLOR = [0.2, 0.9, 1];
const BOOST_COLOR = [1, 0.85, 0.1];
const SPARK_COLOR = [1, 0.7, 0.2];
const WALL_COLOR = [0.7, 1, 0.1];

const PLUME_SECONDS = 0.8;

const TIER_COLORS = [[0.3, 0.66, 1], [1, 0.54, 0], [1, 0.17, 0.85]];     // match HEX.driftTier

const jitter = (scale) => (Math.random() - 0.5) * scale;

/** Particle effects: exhaust, rail sparks, wall-ride dust and one-off bursts. */
export class RaceEffects {
  constructor(world) { this.world = world; }

  /** Per-frame trails for every ship. */
  trails(ships, track, dt = 1 / 60) {
    const particles = this.world.particles;
    if (this.plume && this.plume.left > 0) {            // the exhaust plume: dense black puffs left hanging behind the tail
      this.plume.left -= dt;
      const { ship } = this.plume;
      for (let i = 0; i < 4; i++) {
        const p = track.worldPos(ship.s - 2.4, ship.x + jitter(1.4), ship.y + 0.3 + Math.random() * 0.8);
        this.world.smoke.emit(p.x, p.y, p.z, jitter(5), 0.5 + Math.random() * 2, jitter(5), 2.2 + Math.random() * 2.2, 1.1 + Math.random(), 3.0);
      }
    }
    for (const ship of ships) {
      const boosting = ship.boostEnv > 0.1;
      const back = track.worldPos(ship.s - 2.4, ship.x, ship.y);
      for (let i = 0; i < (boosting ? 3 : 1); i++) {
        if (Math.random() < (ship.isPlayer ? 0.9 : 0.5)) {
          particles.emit(back.x, back.y, back.z, jitter(2), jitter(1.5), jitter(2), boosting ? BOOST_COLOR : ENGINE_COLOR, 0.35);
        }
      }
      if (ship.slowT > 0 && Math.random() < 0.55) this.puff(ship, track);
      if (ship.drift.on && ship.drift.tier >= 0) this.driftSparks(ship, track);          // a slowed ship trails smoke
      if (ship.scraping > 0.4 && Math.random() < 0.8) {
        const side = track.worldPos(ship.s, ship.x + Math.sign(ship.x) * 1.2, ship.y);
        particles.emit(side.x, side.y, side.z, jitter(6), 2 + Math.random() * 4, jitter(6), SPARK_COLOR, 0.3);
      }
      if (ship.wallRide > 0.5 && Math.random() < 0.7) {
        const p = track.worldPos(ship.s, ship.x, ship.y - 0.6);
        particles.emit(p.x, p.y, p.z, jitter(3), Math.random() * 2, jitter(3), WALL_COLOR, 0.4);
      }
    }
  }

  /** A burst of `count` particles at a ship. */
  burst(ship, track, color, count) {
    const p = track.worldPos(ship.s, ship.x, ship.y);
    for (let i = 0; i < count; i++) {
      this.world.particles.emit(p.x, p.y, p.z, jitter(14), Math.random() * 9, jitter(14), color, 0.5 + Math.random() * 0.5);
    }
  }

  /** The pint exhaust: a belch of black smoke thrown out behind the ship. */
  blast(ship, track) {
    this.plume = { ship, left: PLUME_SECONDS };                             // the tail keeps belching for a moment (see trails)
    const S = track.sample(ship.s);
    const fx = -Math.sin(S.yaw), fz = -Math.cos(S.yaw);                     // forward, in world space
    for (let i = 0; i < 40; i++) {
      const p = track.worldPos(ship.s - 2.5 - Math.random() * 3, ship.x + jitter(2), ship.y + Math.random());
      // the cloud starts out moving with the ship, then drag leaves it billowing behind
      const along = ship.vs * 0.62 - (6 + Math.random() * 22);
      this.world.smoke.emit(p.x, p.y, p.z, fx * along + jitter(12), 1 + Math.random() * 4, fz * along + jitter(12), 2.5 + Math.random() * 3, 1.4 + Math.random() * 1.2, 3.0);
    }
  }

  /** Sparks off the outside rear of a sliding craft, coloured by drift tier (none, blue, orange, pink). */
  driftSparks(ship, track) {
    const color = ship.drift.tier === 0 ? SPARK_COLOR : TIER_COLORS[ship.drift.tier - 1];
    const p = track.worldPos(ship.s - 1.8, ship.x - ship.drift.dir * 1.2, ship.y - 0.5);
    for (let i = 0; i < 2; i++) this.world.particles.emit(p.x, p.y, p.z, jitter(7) - ship.drift.dir * 4, 1 + Math.random() * 3, jitter(7), color, 0.3);
  }

  /** A few puffs off a ship (hit by smoke, or just slowed). */
  puff(ship, track, count = 1) {
    for (let i = 0; i < count; i++) {
      const p = track.worldPos(ship.s - 1.5, ship.x + jitter(1.5), ship.y + 0.4);
      this.world.smoke.emit(p.x, p.y, p.z, jitter(3), 1 + Math.random() * 2, jitter(3), 1.8 + Math.random() * 1.5, 0.9 + Math.random() * 0.8, 2.4);
    }
  }

  /** A ring of particles racing outwards. */
  pulse(ship, track, color) {
    const p = track.worldPos(ship.s, ship.x, ship.y);
    for (let i = 0; i < 64; i++) {
      const a = (i / 64) * Math.PI * 2, speed = 24 + Math.random() * 6;
      this.world.particles.emit(p.x, p.y, p.z, Math.cos(a) * speed, 1 + Math.random() * 2, Math.sin(a) * speed, color, 0.7);
    }
  }
}
