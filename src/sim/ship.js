import { V0, PIECES } from './pieces.js';

// All numbers are tuned at 120 BPM. The race loop feeds in dt * (bpm / 120) so
// every track/trajectory is geometrically identical whatever the song tempo.
export const G = 9;            // floaty gravity
export const HOVER = 1.2;
export const HOP_VY = 7.5;
export const OBST_H = 3.5;       // obstacle top above the surface; hop over it
const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class Ship {
  constructor(name, opts = {}) {
    this.name = name;
    this.isPlayer = !!opts.isPlayer;
    this.color = opts.color ?? 0xffffff;
    this.skill = opts.skill ?? 1;
    this.collectsPints = !!opts.isPlayer;
    this.reset(0, 0);
  }

  reset(s, x) {
    this.s = s; this.x = x; this.y = 0; this.pintCue = null;
    this.vs = 0; this.vx = 0; this.vy = 0;
    this.grounded = true;
    this.airTime = 0; this.lastAir = 0;
    this.boostEnv = 0; this.crashEnv = 0;
    this.wallRide = 0; this.scraping = 0;
    this.spin = 0; this.spinTotal = 0;
    this.padCool = 0; this.bumpCool = 0; this.invuln = 0; this.hopCool = 0; this.pintHold = 0;
    this.got = new Set();
    this.checkpoint = 0;
    this.finished = false; this.finishTime = 0;
    this.roll = 0; this.pitch = 0; this.heading = 0;
    this.trickScore = 0; this.crashes = 0;
    this.placed = false;
    this.events = [];
    this._snap = true;
  }

  /**
   * Advance by dt sim-seconds.
   * input: { steer:-1..1, speedMul:number, trick:boolean }
   */
  step(dt, input, track) {
    const ev = this.events;
    const S = track.sample(this.s, this._S || (this._S = track.makeSample()));

    if (this._snap) {           // first frame: sit on the surface
      this.y = track.height(S, this.x) + HOVER;
      this._snap = false;
    }

    // --- longitudinal ------------------------------------------------------
    const boostMul = 1 + 0.6 * this.boostEnv;
    let vt = V0 * input.speedMul * boostMul * (1 - clamp(S.slope, -0.5, 0.5) * 0.5);
    if (this.finished) vt = V0 * 0.3;
    // the ramp is a launch strip: nobody (player or AI) gets stuck short of the gap
    if (S.ramp && this.grounded && !this.finished) vt = Math.max(vt, V0 * 0.97);
    const k = S.ramp && this.grounded ? 5 : this.grounded ? 1.6 : 0.12;
    this.vs += (vt - this.vs) * Math.min(1, k * dt);

    // --- lateral -----------------------------------------------------------
    let ax = input.steer * (this.grounded ? 48 : 16);
    if (this.grounded) ax += -G * track.dhdx(S, this.x) * 0.9 + S.curv * this.vs * this.vs * 0.55;
    this.vx += ax * dt;
    this.vx -= this.vx * (this.grounded ? 3 : 0.6) * Math.min(1, dt);

    this.s += this.vs * dt;
    this.x += this.vx * dt;

    // --- vertical ----------------------------------------------------------
    track.sample(this.s, S);
    this.hopCool -= dt;
    if (input.hop && this.grounded && this.hopCool <= 0 && !this.finished) {
      this.vy = HOP_VY + Math.max(0, S.slope) * this.vs * 0.5;
      this.grounded = false; this.hopCool = 0.35;
      ev.push({ type: 'hop' });
    }
    this.vy -= G * dt;
    this.y += this.vy * dt;
    const wasGrounded = this.grounded;
    let landedImpact = 0;
    this.grounded = false;
    if (S.solid) {
      const floor = track.height(S, this.x) + HOVER;
      const sVy = S.slope * this.vs + track.dhdx(S, this.x) * this.vx;
      if (this.y <= floor) {
        if (!wasGrounded) landedImpact = Math.max(0, sVy - this.vy);
        this.y = floor; this.vy = sVy; this.grounded = true;
      } else if (wasGrounded && this.y - floor < 0.25 && this.vy <= sVy + 1.0) {
        this.y = floor; this.vy = sVy; this.grounded = true;      // glue to crests
      }
    }

    // --- air bookkeeping -----------------------------------------------------
    if (!this.grounded) {
      this.airTime += dt;
      if (this.airTime > 0.15) {
        if (input.trick) this.spin += 9.5 * dt;
        else if (this.spin > 0.05) {       // let go: finish the rotation you started
          const target = Math.ceil(this.spin / TAU - 1e-6) * TAU;
          this.spin = Math.min(target, this.spin + 9.5 * dt);
        }
      }
    } else if (!wasGrounded) {
      this.lastAir = this.airTime;
      if (this.airTime > 0.35) ev.push({ type: 'land', impact: landedImpact, air: this.airTime });
      this.resolveTrick(ev);
      this.airTime = 0;
    }

    // --- rails -----------------------------------------------------------------
    this.scraping = 0;
    if (S.solid && S.rails) {
      const lim = (this.x < 0 ? S.halfWL : S.halfWR) - 1.3;
      if (Math.abs(this.x) > lim) {
        const hit = Math.abs(this.vx);
        this.x = lim * Math.sign(this.x);
        if (this.vx * Math.sign(this.x) > 0) {
          this.vx = -this.vx * 0.4;
          this.vs *= 1 - Math.min(0.1, hit * 0.008);
          if (hit > 12) ev.push({ type: 'scrape', impact: hit });
        }
        this.scraping = 1;
      } else if (Math.abs(this.x) > lim - 0.4) this.scraping = 0.5;
    }

    // --- wall riding -------------------------------------------------------------
    const wallAmt = this.x < 0 ? S.pipeL : S.pipeR, wallHw = this.x < 0 ? S.halfWL : S.halfWR;
    const onWall = wallAmt > 0.5 && this.grounded && Math.abs(this.x) > wallHw * 0.45;
    this.wallRide += ((onWall ? 1 : 0) - this.wallRide) * Math.min(1, dt * 5);
    if (onWall) this.boostEnv = Math.max(this.boostEnv, 0.35);

    // --- pads ---------------------------------------------------------------------
    this.padCool -= dt;
    if (S.pad && this.grounded && Math.abs(this.x) <= 4.2) {
      if (this.padCool <= 0) ev.push({ type: 'boost' });
      this.padCool = 0.5;
      this.boostEnv = 1;
    }

    // --- obstacles ------------------------------------------------------------------
    this.invuln -= dt;
    if (this.invuln <= 0 && track.obstacles.length) {
      for (const o of track.obstaclesNear(this.s - 4, this.s + 4)) {
        if (o.hitT > 0) continue;
        if (Math.abs(o.s - this.s) < 2.6 && Math.abs(o.x - this.x) < 3.1 && this.y - track.height(S, o.x) < OBST_H) {
          o.hitT = 4;
          this.crash(0.45, ev, 'obstacle');
          this.vx = (this.x >= o.x ? 1 : -1) * 9;
          break;
        }
      }
    }

    // --- pickups ----------------------------------------------------------------------
    for (const q of track.pickupsNear(this.s - 3, this.s + 3)) {
      if (this.got.has(q.id)) continue;
      if (q.kind === 'pint' && !this.collectsPints) continue;
      if (Math.abs(q.s - this.s) > 2.6 || Math.abs(q.x - this.x) > 2.7) continue;
      if (Math.abs(this.y - (track.height(S, q.x) + q.h)) > 3) continue;
      this.got.add(q.id);
      if (q.kind === 'orb') this.boostEnv = Math.max(this.boostEnv, 0.6);
      else if (q.kind === 'wallpad') this.boostEnv = 1;
      else if (q.kind === 'pint') { this.pintHold = 1; this.boostEnv = 1; this.pintCue = q.cue; }
      ev.push({ type: 'pickup', kind: q.kind, pickup: q });
    }
    if (this.pintHold > 0) { this.pintHold -= dt; this.boostEnv = 1; }

    // --- timers ------------------------------------------------------------------------
    this.boostEnv = Math.max(0, this.boostEnv - dt / 2.2);
    this.crashEnv = Math.max(0, this.crashEnv - dt / 1.1);

    // --- falling out of the world -----------------------------------------------------------
    if (!S.solid && this.y < S.y - 14) this.respawn(track, ev);

    // checkpoint = start of the piece we last drove on
    if (this.grounded && S.solid) {
      let pi = Math.min(track.pieceIndexAt(this.s), track.pieces.length - 1);
      // never respawn ON a jump: back up to the piece before so there is a run-up
      if (pi > 0 && track.pieces[pi] && PIECES[track.pieces[pi].type].kind === 'jump') pi--;
      this.checkpoint = track.pieceStart[pi];
    }

    // --- finish ---------------------------------------------------------------------------------
    if (!this.finished && this.s >= track.length) { this.finished = true; ev.push({ type: 'finish' }); }
    const maxS = track.totalLength - 3;
    if (this.s > maxS) { this.s = maxS; this.vs = Math.min(this.vs, 4); }

    // --- visual attitude ----------------------------------------------------------------------------
    const tp = this.grounded ? Math.atan(S.slope) : Math.atan2(this.vy, Math.max(1, this.vs)) * 0.7;
    const tr = (this.grounded ? Math.atan(track.dhdx(S, this.x)) : 0) - this.vx * 0.025;
    this.pitch += (tp - this.pitch) * Math.min(1, dt * 8);
    this.roll += (tr - this.roll) * Math.min(1, dt * 8);
    this.heading = S.yaw;
  }

  resolveTrick(ev) {
    if (this.spin > 1.2) {
      const rem = ((this.spin % TAU) + TAU) % TAU;
      const aligned = rem < 1 || rem > TAU - 1;
      if (aligned && this.spin >= 5) {
        this.boostEnv = 1;
        this.trickScore += Math.round(this.spin / TAU) * 500;
        ev.push({ type: 'trick', spins: Math.round(this.spin / TAU) });
      } else {
        this.crash(0.7, ev, 'botched');
      }
    }
    this.spin = 0;
  }

  crash(keep, ev, why) {
    this.vs *= keep;
    this.crashEnv = 1;
    this.invuln = 0.7;
    this.crashes++;
    this.boostEnv = 0;
    ev.push({ type: 'crash', why });
  }

  respawn(track, ev) {
    const s = Math.max(0, this.checkpoint - 2);
    const S = track.sample(s);
    this.s = s; this.x = 0; this.vx = 0; this.vs = V0 * 0.9; this.spin = 0; this.pintHold = 0;
    this.y = track.height(S, 0) + HOVER; this.vy = 0;
    this.grounded = true; this.airTime = 0;
    this.crashEnv = 1; this.invuln = 1.5; this.boostEnv = 0;
    this.crashes++;
    ev.push({ type: 'respawn' });
  }
}

/** Simple lane-picking AI. Produces the same inputs a player would. */
export class AIDriver {
  constructor(ship, rng) {
    this.ship = ship;
    this.rng = rng;
    this.laneBias = (rng() - 0.5) * 4;
    this.wanderPhase = rng() * 10;
    this.tTrick = 0;
  }

  control(track, playerS, dt, time) {
    const sh = this.ship;
    const S = track.sample(sh.s);
    const piece = track.pieces[Math.min(S.piece, track.pieces.length - 1)];
    const kind = piece ? PIECES[piece.type].kind : 'road';

    // lane target
    let tx = this.laneBias * 0.6 + Math.sin(time * 0.4 + this.wanderPhase) * 1.5;
    const ahead = track.obstaclesNear(sh.s, sh.s + 36).filter((o) => o.hitT <= 0);
    if (ahead.length) {
      const o = ahead[0];
      const cands = [-5.5, -2.5, 0, 2.5, 5.5];
      let best = tx, bestScore = -1e9;
      for (const c of cands) {
        let score = -Math.abs(c - sh.x) * 0.3;
        for (const q of ahead) score += Math.min(Math.abs(q.x - c), 6) * 2;
        if (score > bestScore) { bestScore = score; best = c; }
      }
      tx = best;
      void o;
    }
    const nextJump = this.nextKind(track, sh.s, 'jump', 50);
    if (kind === 'jump' || nextJump) tx = 0;
    else if (kind === 'pad' || this.nextKind(track, sh.s, 'pad', 25)) tx = clamp(tx, -1.5, 1.5);
    else if (kind === 'pipe' && sh.skill > 0.98) tx = Math.sign(this.laneBias || 1) * 10.5;
    else if (piece && PIECES[piece.type].turn && sh.skill > 0.97) tx = Math.sign(PIECES[piece.type].turn) * 9.6;   // ride the bobsleigh wall

    const steer = clamp((tx - sh.x) * 0.55 - sh.vx * 0.3, -1, 1);

    // rubber band
    const gap = playerS - sh.s;                    // + => player is ahead of me
    let mul = sh.skill * (1 + clamp(gap / 220, -0.1, 0.16));
    if (kind === 'jump' || nextJump) mul = Math.max(mul, 1.0);

    // tricks when airborne for long enough
    let trick = false;
    if (!sh.grounded && sh.airTime > 0.3 && sh.skill > 0.97) {
      this.tTrick += dt;
      trick = sh.spin < 6.4 && sh.airTime < 1.5;
    } else this.tTrick = 0;

    return { steer, speedMul: mul, trick };
  }

  nextKind(track, s, kind, dist) {
    const a = track.pieceIndexAt(s);
    for (let pi = a; pi < track.pieces.length; pi++) {
      if (track.pieceStart[pi] > s + dist) break;
      if (PIECES[track.pieces[pi].type].kind === kind && track.pieceStart[pi] + 1 > s - 2) return true;
    }
    return false;
  }
}

/** Ship-vs-ship contact (cheap capsule check in track space). */
export function collideShips(a, b, dt) {
  a.bumpCool -= dt; b.bumpCool -= dt;
  const ds = a.s - b.s, dx = a.x - b.x;
  if (Math.abs(ds) < 3.4 && Math.abs(dx) < 2.6 && Math.abs(a.y - b.y) < 3) {
    const push = (2.6 - Math.abs(dx)) * 0.5;
    const dir = dx >= 0 ? 1 : -1;
    a.x += dir * push; b.x -= dir * push;
    a.vx += dir * 6; b.vx -= dir * 6;
    const front = ds > 0 ? a : b, back = ds > 0 ? b : a;
    back.vs *= 0.97;
    front.vs *= 1.01;
    if (a.bumpCool <= 0 && b.bumpCool <= 0) {
      a.bumpCool = b.bumpCool = 0.4;
      const e = { type: 'bump' };
      a.events.push(e); b.events.push(e);
    }
  }
}
