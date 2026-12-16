const PICKUP_HEIGHT = { tap: 0.4, hat: 1.6, sub: 1.8, note: 2.2 };    // height above the road
const STREAK_KINDS = ['tap', 'hat'];       // the core beat: missing one of these breaks your streak
const HURDLE_HEIGHT = 2.2;                 // a hop clears it
const CONE_REACH = 2.2;

/**
 * Runs the rhythm layer during a race: asks the spawner what should appear, puts
 * taps and notes on the track as pickups and scenery in the world, and keeps score
 * (how many taps and hat orbs you hit, your streak). `world` is the three.js World.
 */
export class RhythmTracker {
  constructor(spawner, world) {
    this.spawner = spawner;
    this.world = world;
    this.stats = { enabled: spawner.enabled, hits: 0, total: 0, streak: 0, best: 0 };
    this.pending = [];
  }

  update(songBeat, player, track) {
    if (!this.spawner.enabled) return;
    for (const e of this.spawner.update(songBeat, player, track)) {
      if (PICKUP_HEIGHT[e.kind] !== undefined) this.addPickup(e, track);
      else if (e.kind === 'hurdle' || e.kind === 'cone') this.addObstacle(e, track);
      else this.world.scenery.spawn(e, track);
    }
    this.world.scenery.update(songBeat, player.s);
    this.world.prunePickups(player.s);
    this.countMisses(player);
  }

  addPickup(e, track) {
    const pickup = track.addPickup({ kind: e.kind, s: e.s, x: e.x, h: PICKUP_HEIGHT[e.kind], beat: e.beat, pitch: e.pitch, playerOnly: true, dynamic: true });
    this.world.addPickupMesh(pickup);
    if (STREAK_KINDS.includes(e.kind)) { this.pending.push(pickup); this.stats.total++; }
  }

  /** Hurdles and slalom cones only ever hurt the player: they are the dance, not a hazard for the AI. */
  addObstacle(e, track) {
    const hurdle = e.kind === 'hurdle';
    const obstacle = track.addObstacle({ kind: e.kind, s: e.s, x: e.x, height: hurdle ? HURDLE_HEIGHT : undefined, reach: hurdle ? 30 : CONE_REACH, depth: hurdle ? 1.4 : undefined, playerOnly: true, dynamic: true });
    this.world.addObstacleMesh(obstacle);
  }

  /** A tap or hat orb the player has driven past without collecting breaks the streak. */
  countMisses(player) {
    this.pending = this.pending.filter((p) => {
      if (p.s > player.s - 3.5) return true;
      if (!player.got.has(p.id)) this.stats.streak = 0;
      return false;
    });
  }

  /** The player picked something up. */
  collected(pickup) {
    if (!STREAK_KINDS.includes(pickup.kind)) return;
    this.stats.hits++;
    this.stats.streak++;
    this.stats.best = Math.max(this.stats.best, this.stats.streak);
  }
}
