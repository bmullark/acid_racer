const ENGINE_COLOR = [0.2, 0.9, 1];
const BOOST_COLOR = [1, 0.85, 0.1];
const SPARK_COLOR = [1, 0.7, 0.2];
const WALL_COLOR = [0.7, 1, 0.1];

const jitter = (scale) => (Math.random() - 0.5) * scale;

/** Particle effects: exhaust, rail sparks, wall-ride dust and one-off bursts. */
export class RaceEffects {
  constructor(world) { this.world = world; }

  /** Per-frame trails for every ship. */
  trails(ships, track) {
    const particles = this.world.particles;
    for (const ship of ships) {
      const boosting = ship.boostEnv > 0.1;
      const back = track.worldPos(ship.s - 2.4, ship.x, ship.y);
      for (let i = 0; i < (boosting ? 3 : 1); i++) {
        if (Math.random() < (ship.isPlayer ? 0.9 : 0.5)) {
          particles.emit(back.x, back.y, back.z, jitter(2), jitter(1.5), jitter(2), boosting ? BOOST_COLOR : ENGINE_COLOR, 0.35);
        }
      }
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
}
