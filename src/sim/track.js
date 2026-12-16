import { STEP, PIECES, ZONE_IDS, RUNOFF_LEN, BEAT_UNITS } from './pieces.js';

// Half-pipe cross-section used by wall-ride pieces.
export const PIPE_FLAT = 3;
const PIPE_K = 0.06;
export const pipeH = (x, amt) => {
  const a = Math.abs(x);
  return a > PIPE_FLAT ? amt * PIPE_K * (a - PIPE_FLAT) ** 2 : 0;
};
export const pipeDh = (x, amt) => {
  const a = Math.abs(x);
  return a > PIPE_FLAT ? amt * 2 * PIPE_K * (a - PIPE_FLAT) * Math.sign(x) : 0;
};

/** Where on the track (s) the player nominally is at a given song beat. */
export const PINT_S0 = 2;
export const beatToS = (beat) => PINT_S0 + beat * BEAT_UNITS;
export const CORNER_WALL = 0.85;       // outer bobsleigh wall height on banked turns

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

function blur(src, radius) {
  const n = src.length, out = new Float32Array(n);
  const w = radius * 2 + 1;
  for (let i = 0; i < n; i++) {
    let s = 0;
    for (let k = -radius; k <= radius; k++) {
      const j = i + k;
      if (j >= 0 && j < n) s += src[j];
    }
    out[i] = s / w;
  }
  return out;
}

/**
 * A track is a chain of pieces sampled every STEP units. The ship lives in
 * track space (s along the centre line, x lateral, y world height), so this
 * class mostly answers "what does the surface look like at (s, x)?".
 */
export class Track {
  /**
   * @param {{type:string, zone?:string, items?:string}[]} pieceList
   * @param {{cues?: {beat:number, kind:string}[]}} [opts]
   */
  constructor(pieceList, opts = {}) {
    this.pieces = pieceList.filter((p) => PIECES[p.type]);
    const defs = this.pieces.map((p) => PIECES[p.type]);
    const lens = defs.map((d) => d.len);
    this.length = lens.reduce((a, b) => a + b, 0);       // race distance
    this.totalLength = this.length + RUNOFF_LEN;
    const nSeg = this.totalLength / STEP;
    const n = (this.n = nSeg + 1);

    const slope = new Float32Array(n);
    const curv = new Float32Array(n);
    const pipeLraw = new Float32Array(n);
    const pipeRraw = new Float32Array(n);
    this.ramp = new Uint8Array(n);
    this.pickups = [];
    this.solid = new Uint8Array(n).fill(1);
    this.rails = new Uint8Array(n).fill(1);
    this.pad = new Uint8Array(n);
    this.zone = new Uint8Array(n);
    this.pieceOf = new Uint16Array(n);
    this.pieceStart = [];         // distance (s) where each piece begins; last entry = runoff start
    this.obstacles = [];

    let s0 = 0;
    for (let pi = 0; pi < defs.length; pi++) {
      const d = defs[pi];
      const a = s0 / STEP;
      const cnt = d.len / STEP;
      this.pieceStart.push(s0);
      const zoneId = Math.max(0, ZONE_IDS.indexOf(this.pieces[pi].zone || 'none'));
      const rise = d.rise || 0;
      let sum = 0;
      for (let k = 0; k < cnt; k++) {
        const i = a + k;
        const u = k * STEP;
        const t = (k + 0.5) / cnt;
        let sl = 0;
        if (d.kind === 'jump') {
          // ramp 0-24, short gap 24-48, long forgiving landing 48-80
          if (u < 24) sl = 0.5 * (u / 24);
          else if (u < 48) sl = -0.0375;
          else sl = -0.32 * (1 - (u - 48) / 32);
          if (u < 24) this.ramp[i] = 1;
          if (u > 24 && u < 48) { this.solid[i] = 0; this.rails[i] = 0; }
        } else if (rise) {
          sl = (rise / d.len) * 6 * t * (1 - t);
        }
        slope[i] = sl;
        sum += sl * STEP;
        curv[i] = (d.turn || 0) / d.len;
        this.zone[i] = zoneId;
        this.pieceOf[i] = pi;
        if (d.kind === 'pad' && ((u >= 8 && u <= 16) || (u >= 24 && u <= 32))) this.pad[i] = 1;
        if (d.kind === 'pipe') {
          const prevPipe = pi > 0 && defs[pi - 1].kind === 'pipe';
          const nextPipe = pi < defs.length - 1 && defs[pi + 1].kind === 'pipe';
          const tin = prevPipe ? 1 : ease(u / (d.len * 0.25));
          const tout = nextPipe ? 1 : ease((d.len - u) / (d.len * 0.25));
          pipeLraw[i] = pipeRraw[i] = Math.min(tin, tout);
        } else if (d.turn) {
          // bobsleigh: banked corners get a raised wall on the OUTSIDE only
          const env = Math.min(ease(u / (d.len * 0.3)), ease((d.len - u) / (d.len * 0.3))) * CORNER_WALL;
          if (d.turn > 0) pipeRraw[i] = env; else pipeLraw[i] = env;
        }
      }
      // rescale so the piece lands exactly on its intended rise
      const fix = (rise - sum) / d.len;
      if (Math.abs(fix) > 1e-6) for (let k = 0; k < cnt; k++) slope[a + k] += fix;
      if (d.kind === 'pad') {
        // a pad spans the full lane; the last sample of a pad strip is exclusive of rails logic
      }
      if (d.kind === 'obst') {
        for (const [u, x] of [[8, -4], [20, 3.5], [32, -3]]) this.obstacles.push({ s: s0 + u, x, piece: pi, hitT: 0 });
      }
      this.addPieceItems(pi, d, s0);
      s0 += d.len;
    }
    // runoff straight
    this.pieceStart.push(s0);
    for (let i = s0 / STEP; i < n; i++) this.pieceOf[i] = defs.length;
    this.pieceOf[n - 1] = defs.length;
    this.zone[n - 1] = 0;

    // smooth curvature so turns ease in and out; bank follows a wider blur
    const curvS = blur(curv, 4);
    const bankRaw = blur(curvS, 6);
    this.curv = curvS;
    this.slope = slope;
    this.pipeL = blur(pipeLraw, 2);
    this.pipeR = blur(pipeRraw, 2);
    this.pipe = new Float32Array(n);
    this.bank = new Float32Array(n);
    this.halfW = new Float32Array(n);
    this.halfWL = new Float32Array(n);
    this.halfWR = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      this.pipe[i] = Math.max(this.pipeL[i], this.pipeR[i]);
      this.bank[i] = clamp(bankRaw[i] * 12.5, -0.3, 0.3);
      this.halfWL[i] = 8 + 12 * this.pipeL[i];
      this.halfWR[i] = 8 + 12 * this.pipeR[i];
      this.halfW[i] = Math.max(this.halfWL[i], this.halfWR[i]);
    }

    // integrate the centre line
    this.px = new Float32Array(n);
    this.py = new Float32Array(n);
    this.pz = new Float32Array(n);
    this.yaw = new Float32Array(n);
    for (let i = 0; i < n - 1; i++) {
      const yawMid = this.yaw[i] + curvS[i] * STEP * 0.5;
      this.yaw[i + 1] = this.yaw[i] + curvS[i] * STEP;
      this.px[i + 1] = this.px[i] - Math.sin(yawMid) * STEP;
      this.pz[i + 1] = this.pz[i] - Math.cos(yawMid) * STEP;
      this.py[i + 1] = this.py[i] + slope[i] * STEP;
    }

    let minY = Infinity;
    for (let i = 0; i < n; i++) minY = Math.min(minY, this.py[i] - this.halfW[i]);
    this.minY = minY;
    this.obstacles.sort((a, b) => a.s - b.s);
    this.addCuePickups(opts.cues || []);
    this.pickups.sort((a, b) => a.s - b.s);
    this.pickups.forEach((p, k) => { p.id = k; });
    this._tmp = this.makeSample();
  }

  /** Collectables that belong to a piece: orb trails, wall boost pads. */
  addPieceItems(pi, d, s0) {
    const p = this.pieces[pi];
    if (p.items === 'orbs') {
      for (let k = 0; k < 6; k++) {
        const u = d.len * (0.1 + 0.16 * k);
        this.pickups.push({ kind: 'orb', s: s0 + u, x: 3.2 * Math.sin(k * 1.3 + pi), h: 1.2, piece: pi });
      }
    }
    if (d.kind === 'pipe') {
      for (const f of [0.3, 0.7]) for (const side of [-1, 1]) {
        this.pickups.push({ kind: 'wallpad', s: s0 + d.len * f, x: side * 10.5, h: 1.2, piece: pi });
      }
    } else if (d.turn) {
      const side = d.turn > 0 ? 1 : -1;               // outside of the corner
      for (const f of [0.35, 0.65]) this.pickups.push({ kind: 'wallpad', s: s0 + d.len * f, x: side * 9.6, h: 1.2, piece: pi });
    }
  }

  /** Song-driven collectables: one pint on the track for every "drink" cue. */
  addCuePickups(cues) {
    const lanes = [-3.6, 0, 3.6, 0];
    let n = 0;
    for (const c of cues) {
      if (c.kind !== 'drink') continue;
      const s = beatToS(c.beat);
      if (s < 12 || s > this.length - 6) continue;
      this.pickups.push({ kind: 'pint', s, x: lanes[n++ % lanes.length], h: 2.4, cue: c, piece: this.pieceIndexAt(s) });
    }
  }

  pickupsNear(a, b) {
    const r = [];
    for (const p of this.pickups) {
      if (p.s > b) break;
      if (p.s >= a) r.push(p);
    }
    return r;
  }

  makeSample() {
    return { i: 0, s: 0, x: 0, y: 0, z: 0, yaw: 0, curv: 0, bank: 0, pipe: 0, pipeL: 0, pipeR: 0, halfWL: 8, halfWR: 8, ramp: 0, halfW: 8, slope: 0, solid: 1, rails: 1, pad: 0, zone: 0, piece: 0 };
  }

  /** Interpolated track state at distance s. */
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
    o.pipe = L(this.pipe); o.halfW = L(this.halfW);
    o.pipeL = L(this.pipeL); o.pipeR = L(this.pipeR); o.halfWL = L(this.halfWL); o.halfWR = L(this.halfWR);
    o.ramp = this.ramp[i] & this.ramp[j];
    o.slope = this.slope[i] + (this.slope[Math.min(j, this.n - 1)] - this.slope[i]) * f;
    o.solid = this.solid[i] & this.solid[j];
    o.rails = this.rails[i] & this.rails[j];
    o.pad = this.pad[i] & this.pad[j];
    o.zone = this.zone[f < 0.5 ? i : j];
    o.piece = this.pieceOf[i];
    return o;
  }

  /** Surface height of a sample at lateral offset x. */
  height(o, x) { return o.y + x * o.bank + pipeH(x, x < 0 ? o.pipeL : o.pipeR); }
  dhdx(o, x) { return o.bank + pipeDh(x, x < 0 ? o.pipeL : o.pipeR); }
  /** Same, straight from the sample arrays (used by the mesh builders). */
  heightAt(i, x) { return this.py[i] + x * this.bank[i] + pipeH(x, x < 0 ? this.pipeL[i] : this.pipeR[i]); }

  /** World position for track-space coordinates. */
  worldPos(s, x, y, out = { x: 0, y: 0, z: 0 }) {
    const o = this.sample(s, this._tmp);
    out.x = o.x + Math.cos(o.yaw) * x;
    out.z = o.z - Math.sin(o.yaw) * x;
    out.y = y;
    return out;
  }

  pieceIndexAt(s) {
    const i = clamp(Math.floor(s / STEP), 0, this.n - 1);
    return this.pieceOf[i];
  }

  /** Progress 0..1 through the piece containing s. */
  pieceT(s) {
    const pi = this.pieceIndexAt(s);
    const a = this.pieceStart[pi];
    const b = pi + 1 < this.pieceStart.length ? this.pieceStart[pi + 1] : this.totalLength;
    return clamp((s - a) / (b - a), 0, 1);
  }

  pieceRange(pi) {
    const a = this.pieceStart[pi];
    const b = pi + 1 < this.pieceStart.length ? this.pieceStart[pi + 1] : this.totalLength;
    return [a, b];
  }

  /** Obstacles whose s is within [a, b]. */
  obstaclesNear(a, b) {
    const r = [];
    for (const o of this.obstacles) {
      if (o.s > b) break;
      if (o.s >= a) r.push(o);
    }
    return r;
  }
}
