import * as THREE from 'three';
import { HEX } from './palette.js';

/**
 * The fence across the road that a snare hit asks you to hop: a neon steeplechase jump. Posts and a chevron
 * hoarding with a bright top rail. The hole behind it is gapMesh.js.
 * Every corner is placed on the road's own surface, so the fence follows a banked or curving road and never
 * shows underneath it.
 */
const DEPTH = 0.45;                    // half the thickness of a post
const POST_GAP = 4;                    // about this far between posts
const POST_WIDTH = 0.22;
const END_POST = { width: 0.42, above: 1.5 };      // the two gateposts stand taller than the rail
const STRIPE = 1.1;

export const rgb = (hex) => new THREE.Color(hex).toArray();

/** Collects coloured quads given in road coordinates: [x across, height above the road, distance past the fence]. */
export class RoadGeometry {
  constructor(track, s) { this.track = track; this.s = s; this.S = track.makeSample(); this.pos = []; this.col = []; }

  point([x, up, ahead]) {
    const s = this.s + ahead;
    const p = this.track.worldPos(s, x, this.track.height(this.track.sample(s, this.S), x) + up);
    return [p.x, p.y, p.z];
  }

  quad(corners, color) {
    const [a, b, c, d] = corners.map((q) => this.point(q));
    this.pos.push(...a, ...b, ...c, ...a, ...c, ...d);
    for (let i = 0; i < 6; i++) this.col.push(...color);
  }

  /** A box from x0 to x1 and from y0 to y1 above the road, `slant` shifting its top sideways. */
  box(x0, x1, y0, y1, depth, color, slant = 0) {
    const dim = color.map((c) => c * 0.55);
    for (const z of [-depth, depth]) this.quad([[x0, y0, z], [x1, y0, z], [x1 + slant, y1, z], [x0 + slant, y1, z]], color);
    this.quad([[x0 + slant, y1, -depth], [x1 + slant, y1, -depth], [x1 + slant, y1, depth], [x0 + slant, y1, depth]], color);
    for (const [low, high] of [[x0, x0 + slant], [x1, x1 + slant]]) this.quad([[low, y0, -depth], [low, y0, depth], [high, y1, depth], [high, y1, -depth]], dim);
  }

  mesh() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  }
}

/** The mesh of a fence obstacle { s, x, reach, height }, in world coordinates. */
export function buildFence(track, o) {
  const left = o.x - o.reach, right = o.x + o.reach, top = o.height;
  const rail = rgb(HEX.obstacleEdge), bright = rgb(HEX.hurdle), dark = rgb(HEX.fenceDark);
  const g = new RoadGeometry(track, o.s);

  const stripes = Math.round((right - left) / STRIPE), wide = (right - left) / stripes;
  for (let k = 0; k < stripes; k++) {                                       // the hoarding, its stripes leaning in towards the middle
    const x = left + k * wide, outer = k === 0 || k === stripes - 1;
    g.box(x, x + wide, top * 0.3, top * 0.74, 0.12, k % 2 ? bright : dark, outer ? 0 : (k < stripes / 2 ? 1 : -1) * wide * 0.5);
    g.box(x, x + wide, top - 0.3, top, 0.2, rail);
  }
  const bays = Math.max(1, Math.round((right - left) / POST_GAP));
  for (let k = 1; k < bays; k++) { const x = left + (k * (right - left)) / bays; g.box(x - POST_WIDTH, x + POST_WIDTH, 0, top, DEPTH * 0.6, bright); }
  for (const x of [left + END_POST.width, right - END_POST.width]) {
    g.box(x - END_POST.width, x + END_POST.width, 0, top + END_POST.above, DEPTH, bright);
    g.box(x - END_POST.width * 1.4, x + END_POST.width * 1.4, top + END_POST.above, top + END_POST.above + 0.5, DEPTH * 1.4, rail);
  }
  return g.mesh();
}
