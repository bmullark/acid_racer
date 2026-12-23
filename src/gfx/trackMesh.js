import * as THREE from 'three';
import { STEP, PIPE_FLAT } from '../sim/constants.js';
import { ZONES, ZONE_IDS } from '../sim/zones.js';
import { clamp } from '../util/math.js';
import { COLORS as C, mixColor as mix } from './palette.js';

/** The road surface, edge colouring and rails of one piece, as vertex-coloured geometry. One mesh per piece lets us pick and highlight them. */
export function buildPieceGeometry(track, pi) {
  const [s0, s1] = track.pieceRange(pi);
  const a = Math.round(s0 / STEP);
  const b = Math.min(Math.round(s1 / STEP), track.n - 1);
  const J = 16;
  const pos = [], col = [], idx = [];
  const rows = b - a + 1;

  for (let i = a; i <= b; i++) {
    const hwL = track.halfWL[i], hwR = track.halfWR[i];
    const cx = track.px[i], cz = track.pz[i], yaw = track.yaw[i];
    const rx = Math.cos(yaw), rz = -Math.sin(yaw);
    const stripe = Math.floor((i * STEP) / 10) & 1;
    const zid = track.zone[Math.min(i, Math.max(a, b - 1))];
    const zc = ZONES[ZONE_IDS[zid]].color;
    const hasZone = zid > 0;
    for (let j = 0; j <= J; j++) {
      const x = -hwL + ((hwL + hwR) * j) / J;
      const ax = Math.abs(x);
      const pa = x < 0 ? track.pipeL[i] : track.pipeR[i];
      const lx = x * track.rollC[i];                             // a corkscrew rolls the road's sideways axis up off the level
      pos.push(cx + rx * lx, track.heightAt(i, x), cz + rz * lx);
      let c = stripe ? C.roadB : C.roadA;
      if (pa > 0 && ax > PIPE_FLAT) c = mix(c, C.pipe, clamp((ax - PIPE_FLAT) / 17, 0, 1) * 0.75 * pa);
      if (ax < (hwL + hwR) / J * 0.5 && Math.floor((i * STEP) / 4) & 1) c = mix(c, C.center, 0.85);
      if (track.pump[i] === 1 && ax < hwL + hwR) c = mix(c, C.whoop, 0.55);          // bright bands where the crests are: pump here
      if (track.pad[i] && ax <= 4.01) c = stripe ? C.pad : mix(C.pad, [0.4, 0.3, 0], 0.5);
      if (hasZone) c = mix(c, zc, 0.22);
      if (j === 0 || j === J) c = hasZone ? mix(C.edge, zc, 0.65) : C.edge;
      else if (j === 1 || j === J - 1) c = mix(c, C.edge, 0.22);
      col.push(c[0], c[1], c[2]);
    }
  }
  const W = J + 1;
  for (let r = 0; r < rows - 1; r++) {
    const i = a + r;
    if (!(track.solid[i] && track.solid[i + 1])) continue;
    for (let j = 0; j < J; j++) {
      const p = r * W + j, q = (r + 1) * W + j;
      idx.push(p, q, p + 1, p + 1, q, q + 1);
    }
  }

  // rails
  let vbase = pos.length / 3;
  for (const side of [-1, 1]) {
    for (let i = a; i <= b; i++) {
      const hw = side < 0 ? track.halfWL[i] : track.halfWR[i];
      const cx = track.px[i], cz = track.pz[i], yaw = track.yaw[i];
      const rx = Math.cos(yaw), rz = -Math.sin(yaw);
      const x = side * hw, y = track.heightAt(i, x);
      const zid = track.zone[Math.min(i, Math.max(a, b - 1))];
      const rc = zid > 0 ? mix(C.rail, ZONES[ZONE_IDS[zid]].color, 0.6) : C.rail;
      const lift = 1.5, ahead = lift * track.nF[i];             // rails stand along the road normal (upside down in a loop)
      const c = track.rollC[i], aside = (x - side * 0.3) * c - lift * track.rollS[i];
      pos.push(cx + rx * x * c, y, cz + rz * x * c,
        cx + rx * aside - Math.sin(yaw) * ahead, y + lift * track.nY[i] - side * 0.3 * track.rollS[i], cz + rz * aside - Math.cos(yaw) * ahead);
      const k = (Math.floor((i * STEP) / 10) & 1) ? 1 : 0.7;
      col.push(rc[0] * 0.5, rc[1] * 0.5, rc[2] * 0.5, rc[0] * k, rc[1] * k, rc[2] * k);
    }
    for (let r = 0; r < rows - 1; r++) {
      const i = a + r;
      if (!(track.rails[i] && track.rails[i + 1] && track.solid[i] && track.solid[i + 1])) continue;
      const p = vbase + r * 2;
      idx.push(p, p + 2, p + 1, p + 1, p + 2, p + 3);
    }
    vbase += rows * 2;
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}