/**
 * Runs the rhythm layer during a race: asks the spawner what should appear, puts
 * taps and notes on the track as pickups and scenery in the world, and keeps score
 * (how many taps you hit, your streak). `world` is the three.js World.
 */
export class RhythmTracker {
  constructor(spawner, world) {
    this.spawner = spawner;
    this.world = world;
    this.stats = { enabled: spawner.enabled, hits: 0, total: 0, streak: 0, best: 0 };
    this.pendingTaps = [];
  }

  update(songBeat, player, track) {
    if (!this.spawner.enabled) return;
    for (const e of this.spawner.update(songBeat, player, track)) {
      if (e.kind === 'tap' || e.kind === 'note') this.addPickup(e, track);
      else this.world.scenery.spawn(e, track);
    }
    this.world.scenery.update(songBeat, player.s);
    this.world.prunePickups(player.s);
    this.countMisses(player);
  }

  addPickup(e, track) {
    const isTap = e.kind === 'tap';
    const pickup = track.addPickup({ kind: e.kind, s: e.s, x: e.x, h: isTap ? 0.4 : 2.2, beat: e.beat, pitch: e.pitch, playerOnly: true, dynamic: true });
    this.world.addPickupMesh(pickup);
    if (isTap) { this.pendingTaps.push(pickup); this.stats.total++; }
  }

  /** A tap the player has driven past without collecting breaks the streak. */
  countMisses(player) {
    this.pendingTaps = this.pendingTaps.filter((tap) => {
      if (tap.s > player.s - 3.5) return true;
      if (!player.got.has(tap.id)) this.stats.streak = 0;
      return false;
    });
  }

  /** The player picked something up. */
  collected(pickup) {
    if (pickup.kind !== 'tap') return;
    this.stats.hits++;
    this.stats.streak++;
    this.stats.best = Math.max(this.stats.best, this.stats.streak);
  }
}
