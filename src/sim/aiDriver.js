import { PIECES } from './pieces.js';
import { clamp } from '../util/math.js';
import { THROTTLE, AI_BOOST_BEATS, AI_BOOST } from './constants.js';

const LANES = [-5.5, -2.5, 0, 2.5, 5.5];

/**
 * A lane-picking driver that produces the same inputs a player would:
 * dodges obstacles, centres for jumps and pads, rides outer walls when skilled,
 * spins in the air, and rubber-bands toward the player. Like a player it holds the throttle and boosts
 * every couple of beats (the rhythm orbs are the player's alone, so this stands in for collecting them).
 */
export class AIDriver {
  constructor(ship, rng) {
    this.ship = ship;
    this.laneBias = (rng() - 0.5) * 4;
    this.wanderPhase = rng() * 10;
    this.boostPhase = rng() * AI_BOOST_BEATS;
    this.lastBoost = -1;
  }

  control(track, playerS, dt, time) {
    const sh = this.ship;
    const S = track.sample(sh.s);
    const piece = track.pieces[Math.min(S.piece, track.pieces.length - 1)];
    const def = piece ? PIECES[piece.type] : null;
    const kind = def ? def.kind : 'road';

    const jumpAhead = this.pieceAhead(track, sh.s, 'jump', 50);
    let targetX = this.laneBias * 0.6 + Math.sin(time * 0.4 + this.wanderPhase) * 1.5;
    targetX = this.dodge(track, sh, targetX);
    if (kind === 'jump' || jumpAhead) targetX = 0;
    else if (kind === 'pad' || this.pieceAhead(track, sh.s, 'pad', 25)) targetX = clamp(targetX, -1.5, 1.5);
    else if (kind === 'pipe' && sh.skill > 0.98) targetX = Math.sign(this.laneBias || 1) * 10.5;
    else if (def && def.turn && !def.loop && sh.skill > 0.97) targetX = Math.sign(def.turn) * 9.6;      // ride the bobsleigh wall

    const steer = clamp((targetX - sh.x) * 0.55 - sh.vx * 0.3, -1, 1);

    // rubber band: lag behind -> a little faster, lead -> a little slower
    const gap = playerS - sh.s;
    let speedMul = THROTTLE * sh.skill * (1 + clamp(gap / 220, -0.1, 0.16));
    if (kind === 'jump' || jumpAhead) speedMul = Math.max(speedMul, 1.0);

    const trick = !sh.grounded && sh.airTime > 0.3 && sh.skill > 0.97 && sh.spin < 6.4 && sh.airTime < 1.5;
    void dt;
    const beat = Math.floor((time * 2 + this.boostPhase) / AI_BOOST_BEATS);      // race seconds, counted as beats at 120 BPM (two a second)
    const boost = beat !== this.lastBoost ? AI_BOOST * sh.skill : 0;
    this.lastBoost = beat;
    return { steer, speedMul, trick, boost };
  }

  /** Pick the free lane furthest from the obstacles ahead. */
  dodge(track, sh, fallback) {
    const ahead = track.obstaclesNear(sh.s, sh.s + 36).filter((o) => o.hitT <= 0 && !o.playerOnly);
    if (!ahead.length) return fallback;
    let best = fallback, bestScore = -1e9;
    for (const lane of LANES) {
      let score = -Math.abs(lane - sh.x) * 0.3;
      for (const o of ahead) score += Math.min(Math.abs(o.x - lane), 6) * 2;
      if (score > bestScore) { bestScore = score; best = lane; }
    }
    return best;
  }

  /** Is there a piece of this kind starting within `dist` ahead? */
  pieceAhead(track, s, kind, dist) {
    for (let pi = track.pieceIndexAt(s); pi < track.pieces.length; pi++) {
      if (track.pieceStart[pi] > s + dist) break;
      if (PIECES[track.pieces[pi].type].kind === kind && track.pieceStart[pi] + 1 > s - 2) return true;
    }
    return false;
  }
}
