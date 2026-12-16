import { STEP, PIECES, ZONE_IDS, RUNOFF_LEN } from './pieces.js';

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
  /** @param {{type:string, zone?:string}[]} pieceList */
  constructor(pieceList) {
    this.pieces = pieceList.filter((p) => PIECES[p.type]);
    const defs = this.pieces.map((p) => PIECES[p.type]);
    const lens = defs.map((d) => d.len);
    this.length = lens.reduce((a, b) => a + b, 0);       // race distance
    this.totalLength = this.length + RUNOFF_LEN;
    const nSeg = this.totalLength / STEP;
    const n = (this.n = nSeg + 1);

    const slope = new Float32Array(n);
    const curv = new Float32Array(n);
    const pipe = new Float32Array(n);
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
          if (u < 24) sl = 0.5 * (u / 24);
          else if (u < 56) sl = -0.0375;
          else sl = -0.4 * (1 - (u - 56) / 24);
          if (u > 24 && u < 56) { this.solid[i] = 0; this.rails[i] = 0; }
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
          pipe[i] = Math.min(tin, tout);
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
    this.pipe = pipe;
    this.bank = new Float32Array(n);
    this.halfW = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      this.bank[i] = clamp(bankRaw[i] * 12.5, -0.3, 0.3);
      this.halfW[i] = 8 + 12 * pipe[i];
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
    this._tmp = this.makeSample();
  }

  makeSample() {
    return { i: 0, s: 0, x: 0, y: 0, z: 0, yaw: 0, curv: 0, bank: 0, pipe: 0, halfW: 8, slope: 0, solid: 1, rails: 1, pad: 0, zone: 0, piece: 0 };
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
    o.slope = this.slope[i] + (this.slope[Math.min(j, this.n - 1)] - this.slope[i]) * f;
    o.solid = this.solid[i] & this.solid[j];
    o.rails = this.rails[i] & this.rails[j];
    o.pad = this.pad[i] & this.pad[j];
    o.zone = this.zone[f < 0.5 ? i : j];
    o.piece = this.pieceOf[i];
    return o;
  }

  /** Surface height of a sample at lateral offset x. */
  height(o, x) { return o.y + x * o.bank + pipeH(x, o.pipe); }
  dhdx(o, x) { return o.bank + pipeDh(x, o.pipe); }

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
