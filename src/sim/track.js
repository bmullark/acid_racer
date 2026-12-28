import { STEP, RUNOFF_LEN, JUMP, BASE_HALF_WIDTH, WALL_EXTRA_WIDTH, CORNER_WALL, BANK_GAIN, BANK_MAX, HOVER, LOOP_PADS, LOOP_PAD_LEN } from './constants.js';
import { PIECES } from './pieces.js';
import { ZONE_IDS } from './zones.js';
import { wallHeight, wallSlope } from './crossSection.js';
import { piecePickups, pintPickups } from './trackPickups.js';
import { markLoop, markRoll } from './loop.js';
import { surfLines } from './surfLine.js';
import { pumpSlope, pumpZone } from './pump.js';
import { clamp, smoothstep01, boxBlur } from '../util/math.js';

/**
 * A track is a chain of pieces sampled every STEP units. Ships live in track
 * space (s along the centre line, x lateral, y world height), so this class
 * mostly answers "what does the surface look like at (s, x)?".
 *
 * Per-sample arrays (length n) describe the centre line, bank, wall height per
 * side and flags (solid / rails / pad / ramp). `sample(s)` interpolates them.
 */
export class Track {
  /**
   * @param {{type:string, zone?:string, items?:string}[]} pieceList
   * @param {{cues?: {beat:number, kind:string}[]}} [opts]
   */
  constructor(pieceList, opts = {}) {
    this.pieces = pieceList.filter((p) => PIECES[p.type]);
    const defs = this.pieces.map((p) => PIECES[p.type]);
    this.length = defs.reduce((sum, d) => sum + d.len, 0);          // race distance
    this.totalLength = this.length + RUNOFF_LEN;
    const n = (this.n = this.totalLength / STEP + 1);

    this.solid = new Uint8Array(n).fill(1);
    this.rails = new Uint8Array(n).fill(1);
    this.pad = new Uint8Array(n);
    this.ramp = new Uint8Array(n);
    this.zone = new Uint8Array(n);
    this.pieceOf = new Uint16Array(n);
    this.pump = new Uint8Array(n);                         // 1 on a pump crest window, 2 elsewhere on a pump piece
    this.loop = new Uint8Array(n);                         // 1 inside a loop piece
    this.nF = new Float32Array(n);                         // road normal, forward part (see loop.js)
    this.nY = new Float32Array(n).fill(1);                 // road normal, upward part
    this.loopMid = new Float32Array(n);
    this.loopDrift = new Float32Array(n);
    this.loopRise = new Float32Array(n);
    this.roll = new Uint8Array(n);                         // 1 inside a corkscrew: the road's sideways axis is rolled (rollS, rollC)
    this.rollS = new Float32Array(n);
    this.rollC = new Float32Array(n).fill(1);
    this.pieceStart = [];             // s where each piece begins; last entry = runoff start
    this.obstacles = [];
    this.gaps = [];                   // holes in the road behind fences: { from, to, left, right } (fence.js)
    this.pickups = [];

    const raw = { slope: new Float32Array(n), curv: new Float32Array(n), bankCurv: new Float32Array(n), wallL: new Float32Array(n), wallR: new Float32Array(n) };
    this.layoutPieces(defs, raw);
    this.deriveCrossSection(raw);
    this.integrateCentreLine();

    this.minY = Infinity;
    for (let i = 0; i < n; i++) this.minY = Math.min(this.minY, this.py[i] - this.halfW[i]);
    this.obstacles.sort((a, b) => a.s - b.s);
    const surf = surfLines(this.pieces, this.pieceStart, n);
    this.surfLane = surf.lane;                             // x of the surf line's orbs at each sample, NaN where there is none
    this.pickups.push(...surf.orbs);
    this.pickups.push(...pintPickups(opts.cues || [], this.length, (s) => this.pieceIndexAt(s)));
    this.pickups.sort((a, b) => a.s - b.s);
    this.pickups.forEach((p, k) => { p.id = k; });
    this.nextPickupId = this.pickups.length;
    this._tmp = this.makeSample();
  }

  // ------------------------------------------------------------------ construction
  /** Fill the raw per-sample arrays piece by piece. */
  layoutPieces(defs, raw) {
    let s0 = 0;
    defs.forEach((d, pi) => {
      const first = s0 / STEP;
      const count = d.len / STEP;
      this.pieceStart.push(s0);
      const zoneId = Math.max(0, ZONE_IDS.indexOf(this.pieces[pi].zone || 'none'));
      const rise = d.rise || 0;
      let sum = 0;
      for (let k = 0; k < count; k++) {
        const i = first + k;
        const u = k * STEP;
        const slope = d.kind === 'pump' ? pumpSlope(u + STEP / 2) : d.kind === 'jump' ? this.jumpSlope(i, u, d.jump || JUMP) : rise ? (rise / d.len) * 6 * ((k + 0.5) / count) * (1 - (k + 0.5) / count) : 0;
        raw.slope[i] = slope;
        sum += slope * STEP;
        raw.curv[i] = (d.turn || 0) / d.len;
        raw.bankCurv[i] = raw.curv[i] * (d.bankGain ?? BANK_GAIN);
        if (d.roll) markRoll(this, i, k, count, d);
        else if (d.loop) markLoop(this, i, k, count, d);
        if (d.kind === 'pump') this.pump[i] = pumpZone(u);
        this.zone[i] = zoneId;
        this.pieceOf[i] = pi;
        if (d.kind === 'pad' && ((u >= 8 && u <= 16) || (u >= 24 && u <= 32))) this.pad[i] = 1;
        if (d.loop && LOOP_PADS.some((f) => u >= f * d.len && u <= f * d.len + LOOP_PAD_LEN)) this.pad[i] = 1;
        this.markWalls(defs, pi, d, u, i, raw);
      }
      // rescale so the piece lands exactly on its intended rise
      const fix = (rise - sum) / d.len;
      if (Math.abs(fix) > 1e-6) for (let k = 0; k < count; k++) raw.slope[first + k] += fix;
      if (d.kind === 'obst') {
        for (const [u, x] of [[8, -4], [20, 3.5], [32, -3]]) this.obstacles.push({ s: s0 + u, x, piece: pi, hitT: 0 });
      }
      this.pickups.push(...piecePickups(pi, this.pieces[pi], s0));
      s0 += d.len;
    });
    this.pieceStart.push(s0);                                    // runoff
    for (let i = s0 / STEP; i < this.n; i++) this.pieceOf[i] = defs.length;
    this.zone[this.n - 1] = 0;
  }

  /** Slope of a jump piece at distance u: ramp up, short gap, long forgiving landing. Also flags ramp/gap samples. */
  jumpSlope(i, u, j) {
    if (u < j.rampEnd) { this.ramp[i] = 1; return j.up * (u / j.rampEnd); }
    if (j.lip && u === j.rampEnd) return j.up;                  // keep the full climb to the very lip: a big launch
    if (u < j.gapEnd) { if (u > j.rampEnd) { this.solid[i] = 0; this.rails[i] = 0; } return j.gap; }
    return j.land * (1 - (u - j.gapEnd) / (j.len - j.gapEnd));
  }

  /** Wall-ride pieces get both walls; banked corners get only the outside one. */
  markWalls(defs, pi, d, u, i, raw) {
    if (d.kind === 'pipe') {
      const inFromPrev = pi > 0 && defs[pi - 1].kind === 'pipe';
      const outToNext = pi < defs.length - 1 && defs[pi + 1].kind === 'pipe';
      const tin = inFromPrev ? 1 : smoothstep01(u / (d.len * 0.25));
      const tout = outToNext ? 1 : smoothstep01((d.len - u) / (d.len * 0.25));
      raw.wallL[i] = raw.wallR[i] = Math.min(tin, tout);
    } else if (d.turn && !d.loop) {
      const env = Math.min(smoothstep01(u / (d.len * 0.3)), smoothstep01((d.len - u) / (d.len * 0.3))) * CORNER_WALL;
      if (d.turn > 0) raw.wallR[i] = env; else raw.wallL[i] = env;
    }
  }

  /** Smooth curvature, derive bank and per-side wall/width arrays. */
  deriveCrossSection(raw) {
    const n = this.n;
    const curvSmooth = boxBlur(raw.curv, 4);
    const bankRaw = boxBlur(boxBlur(raw.bankCurv, 4), 6);
    this.curv = curvSmooth;
    this.slope = raw.slope;
    this.pipeL = boxBlur(raw.wallL, 2);
    this.pipeR = boxBlur(raw.wallR, 2);
    this.pipe = new Float32Array(n);
    this.bank = new Float32Array(n);
    this.halfW = new Float32Array(n);
    this.halfWL = new Float32Array(n);
    this.halfWR = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      this.pipe[i] = Math.max(this.pipeL[i], this.pipeR[i]);
      this.bank[i] = this.roll[i] ? 0 : clamp(bankRaw[i], -BANK_MAX, BANK_MAX);
      this.halfWL[i] = BASE_HALF_WIDTH + WALL_EXTRA_WIDTH * this.pipeL[i];
      this.halfWR[i] = BASE_HALF_WIDTH + WALL_EXTRA_WIDTH * this.pipeR[i];
      this.halfW[i] = Math.max(this.halfWL[i], this.halfWR[i]);
    }
  }

  /** Walk the curvature and slope arrays to get the world-space centre line. */
  integrateCentreLine() {
    const n = this.n;
    this.px = new Float32Array(n); this.py = new Float32Array(n); this.pz = new Float32Array(n);
    this.yaw = new Float32Array(n);
    for (let i = 0; i < n - 1; i++) {
      const yawMid = this.yaw[i] + this.curv[i] * STEP * 0.5;
      this.yaw[i + 1] = this.yaw[i] + this.curv[i] * STEP;
      if (this.loop[i]) {                                       // circle in the vertical plane (or a corkscrew's helix), plus a sideways drift
        const ahead = Math.cos(this.loopMid[i]) * STEP, drift = this.loopDrift[i];
        this.px[i + 1] = this.px[i] - Math.sin(yawMid) * ahead + Math.cos(this.yaw[i]) * drift;
        this.pz[i + 1] = this.pz[i] - Math.cos(yawMid) * ahead - Math.sin(this.yaw[i]) * drift;
        this.py[i + 1] = this.py[i] + Math.sin(this.loopMid[i]) * STEP + this.loopRise[i];
        continue;
      }
      this.px[i + 1] = this.px[i] - Math.sin(yawMid) * STEP;
      this.pz[i + 1] = this.pz[i] - Math.cos(yawMid) * STEP;
      this.py[i + 1] = this.py[i] + this.slope[i] * STEP;
    }
  }

  // ------------------------------------------------------------------ queries
  makeSample() {
    return { i: 0, s: 0, x: 0, y: 0, z: 0, yaw: 0, curv: 0, bank: 0, pipe: 0, pipeL: 0, pipeR: 0, halfW: 8, halfWL: 8, halfWR: 8, slope: 0, solid: 1, rails: 1, pad: 0, ramp: 0, zone: 0, piece: 0, loop: 0, nF: 0, nY: 1, pump: 0, roll: 0, rollS: 0, rollC: 1 };
  }

  /**
   * Interpolated track state at distance s. Writes into `o` to avoid allocation;
   * the default `o` is ONE shared object, so pass your own (makeSample()) if you keep two samples at once.
   */
  sample(s, o = this._tmp) {
    const maxS = (this.n - 1) * STEP - 1e-4;
    s = clamp(s, 0, maxS);
    const i = Math.floor(s / STEP);
    const f = s / STEP - i;
    const j = i + 1;
    const L = (a) => a[i] + (a[j] - a[i]) * f;
    o.i = i; o.s = s;
    o.x = L(this.px); o.y = L(this.py); o.z = L(this.pz);
    o.yaw = L(this.yaw); o.curv = L(this.curv); o.bank = L(this.bank);
    o.pipe = L(this.pipe); o.pipeL = L(this.pipeL); o.pipeR = L(this.pipeR);
    o.halfW = L(this.halfW); o.halfWL = L(this.halfWL); o.halfWR = L(this.halfWR);
    o.slope = this.slope[i] + (this.slope[Math.min(j, this.n - 1)] - this.slope[i]) * f;
    o.solid = this.solid[i] & this.solid[j];
    o.rails = this.rails[i] & this.rails[j];
    o.pad = this.pad[i] & this.pad[j];
    o.ramp = this.ramp[i] & this.ramp[j];
    o.nF = L(this.nF); o.nY = L(this.nY);
    o.loop = this.loop[i] | this.loop[j];
    o.roll = this.roll[i] | this.roll[j];
    o.rollS = L(this.rollS); o.rollC = L(this.rollC);
    o.pump = this.pump[i] && this.pump[j] ? this.pump[i] : 0;
    o.zone = this.zone[f < 0.5 ? i : j];
    o.piece = this.pieceOf[i];
    return o;
  }

  /** Surface height of a sample at lateral offset x (a corkscrew's rolled road climbs by x * rollS). */
  height(o, x) { return o.y + x * (o.bank + o.rollS) + wallHeight(x, x < 0 ? o.pipeL : o.pipeR); }
  /** Lateral slope of the surface at x. A corkscrew's roll is left out: the ship is glued there, so it never slides off it. */
  dhdx(o, x) { return o.bank + wallSlope(x, x < 0 ? o.pipeL : o.pipeR); }
  /** Same height, straight from the sample arrays (used by the mesh builders). */
  heightAt(i, x) { return this.py[i] + x * (this.bank[i] + this.rollS[i]) + wallHeight(x, x < 0 ? this.pipeL[i] : this.pipeR[i]); }

  /** World position for track-space coordinates. */
  worldPos(s, x, y, out = { x: 0, y: 0, z: 0 }) {
    const o = this.sample(s, this._tmp);
    out.x = o.x + Math.cos(o.yaw) * x * o.rollC;
    out.z = o.z - Math.sin(o.yaw) * x * o.rollC;
    out.y = y;
    if (o.loop) {                                                // inside a loop "above the road" leans forward/back, in a corkscrew sideways
      out.x -= Math.sin(o.yaw) * HOVER * o.nF + Math.cos(o.yaw) * HOVER * o.rollS;
      out.z -= Math.cos(o.yaw) * HOVER * o.nF - Math.sin(o.yaw) * HOVER * o.rollS;
    }
    return out;
  }

  /** Lateral position of the surf line at s, or null where no orbs are drawn along the bank. */
  surfX(s) { const x = this.surfLane[clamp(Math.floor(s / STEP), 0, this.n - 1)]; return Number.isNaN(x) ? null : x; }

  pieceIndexAt(s) { return this.pieceOf[clamp(Math.floor(s / STEP), 0, this.n - 1)]; }

  /** [start, end) distance of piece pi (the runoff is the last "piece"). */
  pieceRange(pi) {
    const a = this.pieceStart[pi];
    const b = pi + 1 < this.pieceStart.length ? this.pieceStart[pi + 1] : this.totalLength;
    return [a, b];
  }

  /** Add an obstacle while racing (rhythm hurdles). Keeps `obstacles` sorted by s. */
  addObstacle(obstacle) {
    obstacle.piece = this.pieceIndexAt(obstacle.s);
    obstacle.hitT = 0;
    let i = this.obstacles.length;
    while (i > 0 && this.obstacles[i - 1].s > obstacle.s) i--;
    this.obstacles.splice(i, 0, obstacle);
    return obstacle;
  }

  /** Is (s, x) over the hole behind a fence? */
  inGap(s, x) { return this.gaps.some((g) => s > g.from && s < g.to && x >= g.left && x <= g.right); }

  /** Add a pickup while racing (the rhythm layer spawns them ahead of the player). Keeps `pickups` sorted by s. */
  addPickup(pickup) {
    pickup.id = this.nextPickupId++;
    pickup.piece = this.pieceIndexAt(pickup.s);
    let i = this.pickups.length;
    while (i > 0 && this.pickups[i - 1].s > pickup.s) i--;
    this.pickups.splice(i, 0, pickup);
    return pickup;
  }

  /** Obstacles whose s is within [a, b]. */
  obstaclesNear(a, b) { return withinRange(this.obstacles, a, b); }
  /** Pickups whose s is within [a, b]. */
  pickupsNear(a, b) { return withinRange(this.pickups, a, b); }
}

/** Items from an s-sorted list with a <= s <= b. */
function withinRange(sorted, a, b) {
  const out = [];
  for (const item of sorted) {
    if (item.s > b) break;
    if (item.s >= a) out.push(item);
  }
  return out;
}
