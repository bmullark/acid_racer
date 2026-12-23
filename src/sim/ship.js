import { V0, PAD_HALF_WIDTH, GRAVITY, HOVER, HOP_VY, LOOP_MIN_SPEED, WARP_SECONDS, WARP_BOOST } from './constants.js';
import { PIECES } from './pieces.js';
import { updateSpin, resolveLanding, holdTrickBoost } from './tricks.js';
import { hitObstacles, collectPickups } from './shipInteractions.js';
import { loopAngle } from './loop.js';
import { newDrift, updateDrift, endDrift, driftPhysics } from './drift.js';
import { pump, PUMP_HOP_VY, PUMP_COOLDOWN, PUMP_STREAK_TIMEOUT } from './pump.js';
import { statsFor } from './characters.js';
import { clamp } from '../util/math.js';

/**
 * One craft in track space: s along the track, x lateral, y world height.
 * Player and AI ships are the same class; only their inputs differ.
 *
 * step(dt, input, track) advances the sim and pushes gameplay events
 * ('boost', 'crash', 'land', 'scrape', 'trick', 'hop', 'pickup', 'respawn',
 * 'finish') onto `ship.events` for the race layer to turn into sound and UI.
 * input: { steer: -1..1, speedMul: number, trick: boolean, hop?: boolean, boost?: number (AI only: an orb's worth of boost) }
 */
export class Ship {
  constructor(name, opts = {}) {
    this.name = name;
    this.isPlayer = !!opts.isPlayer;
    this.collectsPints = !!opts.isPlayer;
    this.color = opts.color ?? 0xffffff;
    this.skill = opts.skill ?? 1;
    this.character = opts.character ?? null;
    this.stats = opts.stats ?? statsFor(opts.character);
    this.reset(0, 0);
  }

  reset(s, x) {
    this.s = s; this.x = x; this.y = 0;
    this.vs = 0; this.vx = 0; this.vy = 0;
    this.grounded = true;
    this.airTime = 0; this.lastAir = 0;
    this.boostEnv = 0; this.crashEnv = 0;
    this.wallRide = 0; this.scraping = 0;
    this.spin = 0; this.trickHold = 0; this.trickPeak = 1;
    this.padCool = 0; this.bumpCool = 0; this.invuln = 0; this.hopCool = 0;
    this.pintHold = 0; this.pintCue = null;
    this.charge = this.stats ? this.stats.startCharge : 0;       // pints held for the weapon
    this.fireCool = 0;
    this.orbs = 0; this.boltCool = 0;             // orbs collected: one shot each (orbShot.js)
    this.boltHits = 0;                            // orb shots taken; the third stalls the ship
    this.slowMul = 1; this.slowT = 0;             // set by weapons
    this.warp = 0;                                // seconds of portal warp left (fast and invincible)
    this.drift = newDrift();                      // the slide and its charge (drift.js)
    this.pumpStreak = 0; this.pumpIdle = 0;       // good pumps in a row (pump.js)
    this.slip = 0; this.lean = 0;                 // visual: nose offset from the track direction, steering lean
    this.got = new Set();
    this.checkpoint = 0;
    this.finished = false; this.finishTime = 0;
    this.roll = 0; this.pitch = 0; this.heading = 0;
    this.trickScore = 0; this.crashes = 0;
    this.events = [];
    this._snap = true;
  }

  /** 0..1 strength of the warp effect: eases in over the first 0.3 s and out over the last 0.5 s. */
  get warpLevel() {
    return this.warp <= 0 ? 0 : Math.min(1, this.warp / 0.5, (WARP_SECONDS - this.warp) / 0.3);
  }

  step(dt, input, track) {
    const S = track.sample(this.s, this._S || (this._S = track.makeSample()));
    if (this._snap) { this.y = track.height(S, this.x) + HOVER; this._snap = false; }

    if (input.boost && !this.isPlayer) this.boostEnv = Math.max(this.boostEnv, input.boost);
    this.driveForward(dt, input, S);
    this.driveSideways(dt, input, S, track);
    this.s += this.vs * dt;
    this.x += this.vx * dt;

    track.sample(this.s, S);
    this.moveVertically(dt, input, S, track);
    this.hitRailsAndWalls(dt, S);
    this.touchPads(dt, S);
    hitObstacles(this, S, track, this.events);
    collectPickups(this, S, track, this.events);
    this.tickTimers(dt);
    this.checkFallAndFinish(S, track);
    this.updateAttitude(dt, S, track);
  }

  // ------------------------------------------------------------------ motion
  driveForward(dt, input, S) {
    const boostMul = 1 + 0.6 * this.boostEnv * this.stats.boost + (this.warp > 0 ? WARP_BOOST : 0);
    let target = V0 * input.speedMul * boostMul * (1 - clamp(S.slope, -0.5, 0.5) * 0.5) * this.slowMul * this.stats.speed;
    if (this.finished) target = V0 * 0.3;
    // the launch ramp is a strip nobody gets stuck short of the gap on
    const onRamp = (S.ramp || S.loop) && this.grounded && !this.finished;
    if (onRamp) target = Math.max(target, V0 * LOOP_MIN_SPEED);
    const response = (onRamp ? 5 : this.grounded ? 1.6 : 0.12) * this.stats.accel;
    this.vs += (target - this.vs) * Math.min(1, response * dt);
  }

  driveSideways(dt, input, S, track) {
    updateDrift(this, dt, input);
    const slide = driftPhysics(this);
    this.lean = input.steer;
    let ax = input.steer * (this.grounded ? 48 : 16) * this.stats.handling * slide.steer + (this.grounded ? slide.push : 0);
    if (this.grounded) ax += -GRAVITY * track.dhdx(S, this.x) * 0.9 + S.curv * this.vs * this.vs * 0.55 * S.nY;   // upside down in a corkscrew, outward is the other side
    this.vx += ax * dt;
    this.vx -= this.vx * (this.grounded ? slide.grip : 0.6) * Math.min(1, dt);
  }

  /** Hop, gravity, ground gluing, landing and air tricks. */
  moveVertically(dt, input, S, track) {
    const ev = this.events;
    this.hopCool -= dt;
    if (S.loop) { this.rideLoop(S, track); return; }
    if (input.hop && this.grounded && this.hopCool <= 0 && !this.finished) {
      if (S.pump) {                                              // on the whoops, hop is a pump (pump.js)
        pump(this, S);
        this.vy = PUMP_HOP_VY; this.hopCool = PUMP_COOLDOWN;
      } else {
        this.vy = HOP_VY + Math.max(0, S.slope) * this.vs * 0.5;
        this.hopCool = 0.35;
        ev.push({ type: 'hop' });
      }
      this.grounded = false;
    }
    this.pumpIdle = S.pump ? 0 : this.pumpIdle + dt;
    if (this.pumpIdle > PUMP_STREAK_TIMEOUT) this.pumpStreak = 0;
    this.vy -= GRAVITY * dt;
    this.y += this.vy * dt;

    const wasGrounded = this.grounded;
    let landedImpact = 0;
    this.grounded = false;
    if (S.solid) {
      const floor = track.height(S, this.x) + HOVER;
      const surfaceVy = S.slope * this.vs + track.dhdx(S, this.x) * this.vx;
      if (this.y <= floor) {
        if (!wasGrounded) landedImpact = Math.max(0, surfaceVy - this.vy);
        this.y = floor; this.vy = surfaceVy; this.grounded = true;
      } else if (wasGrounded && this.y - floor < 0.25 && this.vy <= surfaceVy + 1.0) {
        this.y = floor; this.vy = surfaceVy; this.grounded = true;      // glue to crests
      }
    }

    if (!this.grounded) {
      this.airTime += dt;
      updateSpin(this, dt, input.trick);
    } else if (!wasGrounded) {
      this.lastAir = this.airTime;
      if (this.airTime > 0.35) ev.push({ type: 'land', impact: landedImpact, air: this.airTime });
      resolveLanding(this, ev);
      this.airTime = 0;
    }
  }

  /** Inside a loop the ship is glued to the road: no gravity, no hop, no way to fall off. */
  rideLoop(S, track) {
    this.y = track.height(S, this.x) + HOVER * S.nY;
    this.vy = 0; this.grounded = true; this.airTime = 0;
  }

  /** A portal: a few seconds of full boost, extra speed and invincibility (the "mask"). */
  enterPortal() {
    this.warp = WARP_SECONDS;
    this.invuln = Math.max(this.invuln, WARP_SECONDS);
    this.boostEnv = 1;
    this.slowMul = 1; this.slowT = 0;                 // the warp shakes off any slow
    this.events.push({ type: 'warp' });
  }

  /** Slow the ship to `mul` of its speed for `seconds` (weapons). `why` names the weapon, for the HUD. */
  applySlow(mul, seconds, why = 'smoke') {
    this.slowMul = Math.min(this.slowMul, mul);
    this.slowT = Math.max(this.slowT, seconds);
    this.events.push({ type: 'slowed', mul, seconds, why });
  }

  /** Side rails bounce you back; riding up a wall gives a passive boost. */
  hitRailsAndWalls(dt, S) {
    this.scraping = 0;
    const side = this.x < 0 ? 'L' : 'R';
    const halfW = side === 'L' ? S.halfWL : S.halfWR;
    const wallAmt = side === 'L' ? S.pipeL : S.pipeR;
    if (S.solid && S.rails) {
      const limit = halfW - 1.3;
      if (Math.abs(this.x) > limit) {
        const hit = Math.abs(this.vx);
        this.x = limit * Math.sign(this.x);
        if (this.vx * Math.sign(this.x) > 0) {
          this.vx = -this.vx * 0.4;
          this.vs *= 1 - Math.min(0.1, hit * 0.008);
          if (hit > 12) this.events.push({ type: 'scrape', impact: hit });
        }
        this.scraping = 1;
      } else if (Math.abs(this.x) > limit - 0.4) this.scraping = 0.5;
    }
    const onWall = wallAmt > 0.5 && this.grounded && Math.abs(this.x) > halfW * 0.45;
    this.wallRide += ((onWall ? 1 : 0) - this.wallRide) * Math.min(1, dt * 5);
    if (onWall) this.boostEnv = Math.max(this.boostEnv, 0.35);
  }

  touchPads(dt, S) {
    this.padCool -= dt;
    if (S.pad && this.grounded && Math.abs(this.x) <= PAD_HALF_WIDTH) {
      if (this.padCool <= 0) this.events.push({ type: 'boost' });
      this.padCool = 0.5;
      this.boostEnv = 1;
    }
  }

  tickTimers(dt) {
    this.invuln -= dt;
    this.fireCool -= dt;
    this.boltCool -= dt;
    if (this.warp > 0) {
      this.warp = Math.max(0, this.warp - dt);
      this.boostEnv = 1;
      this.invuln = Math.max(this.invuln, 0.05);              // nothing hurts you for the whole warp
      if (this.warp === 0) this.events.push({ type: 'warpEnd' });
    }
    this.slowT -= dt;
    if (this.slowT <= 0) this.slowMul += (1 - this.slowMul) * Math.min(1, dt * 3);       // ease back to full speed
    if (this.pintHold > 0) { this.pintHold -= dt; this.boostEnv = 1; }
    holdTrickBoost(this, dt);
    this.boostEnv = Math.max(0, this.boostEnv - dt / 2.2);
    this.crashEnv = Math.max(0, this.crashEnv - dt / 1.1);
  }

  checkFallAndFinish(S, track) {
    if (!S.solid && this.y < S.y - 14) this.respawn(track);

    if (this.grounded && S.solid) {
      let pi = Math.min(track.pieceIndexAt(this.s), track.pieces.length - 1);
      // never respawn ON a jump: back up one piece so there is a run-up
      if (pi > 0 && PIECES[track.pieces[pi].type].kind === 'jump') pi--;
      this.checkpoint = track.pieceStart[pi];
    }

    if (!this.finished && this.s >= track.length) { this.finished = true; this.events.push({ type: 'finish' }); }
    const maxS = track.totalLength - 3;
    if (this.s > maxS) { this.s = maxS; this.vs = Math.min(this.vs, 4); }
  }

  /** Visual pitch/roll/heading used by the renderer. */
  updateAttitude(dt, S, track) {
    if (S.roll) { this.pitch = 0; this.roll = Math.atan2(S.rollS, S.rollC); this.heading = S.yaw; this.slip = 0; return; }
    if (S.loop) { this.pitch = loopAngle(S); this.roll += (0 - this.roll) * Math.min(1, dt * 8); this.heading = S.yaw; this.slip = 0; return; }
    const targetPitch = this.grounded ? Math.atan(S.slope) : Math.atan2(this.vy, Math.max(1, this.vs)) * 0.7;
    const sliding = this.drift.on ? this.drift.dir : 0;
    const targetRoll = (this.grounded ? Math.atan(track.dhdx(S, this.x)) : 0) - this.vx * 0.025 - this.lean * 0.14 - sliding * 0.2;
    this.pitch += (targetPitch - this.pitch) * Math.min(1, dt * 8);
    this.roll += (targetRoll - this.roll) * Math.min(1, dt * 8);
    // the nose points where the craft is going (and a little further into the turn), so it visibly turns
    const targetSlip = -(Math.atan2(this.vx, Math.max(this.vs, 6)) * 1.15 + this.lean * 0.14 + sliding * 0.4);
    this.slip += (targetSlip - this.slip) * Math.min(1, dt * 9);
    this.heading = S.yaw + this.slip;
  }

  // ------------------------------------------------------------------ outcomes
  crash(keep, ev, why) {
    this.vs *= keep;
    this.crashEnv = 1;
    this.invuln = 0.7;
    this.crashes++;
    this.boostEnv = 0; this.trickHold = 0;
    endDrift(this, { boost: false });
    ev.push({ type: 'crash', why });
  }

  respawn(track) {
    const s = Math.max(0, this.checkpoint - 2);
    const S = track.sample(s);
    this.s = s; this.x = 0; this.vx = 0; this.vs = V0 * 0.9; this.spin = 0; this.pintHold = 0; this.slowMul = 1; this.slowT = 0; this.warp = 0; this.warp = 0;
    this.y = track.height(S, 0) + HOVER; this.vy = 0;
    this.grounded = true; this.airTime = 0;
    this.crashEnv = 1; this.invuln = 1.5; this.boostEnv = 0; this.trickHold = 0;
    endDrift(this, { boost: false });
    this.crashes++;
    this.events.push({ type: 'respawn' });
  }
}
