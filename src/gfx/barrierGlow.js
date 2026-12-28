import * as THREE from 'three';
import { HOVER } from '../sim/constants.js';
import { airLean } from '../sim/attitude.js';
import { COLORS } from './palette.js';

/**
 * The wall of light a craft rides when it follows a bend in the air. The track holds it in the bend with nothing
 * there to see, so while it leans on that invisible bank a glowing ribbon is drawn under its belly and
 * trails off behind.
 */
const POINTS = 26;                     // cross-sections in the ribbon
const POINT_GAP = 1.3;                 // units of track between them
const LEAD = 3;                        // the ribbon starts this far ahead of the craft
const ACROSS = [-2.8, -1.2, 0, 1.2, 2.8];          // its cross-section: soft edges, bright middle, curling up at the sides
const SHADE = [0, 0.7, 0.35, 0.7, 0];
const CURL = 0.09;
const BELOW = 1.15;                    // distance from the craft to the ribbon
const AIRBORNE = 0.6;                  // height over the road at which it starts to show, and over how much more it is full
const FULL_LEAN = 0.35;                // the lean at which it is at its brightest
const FADE = 4;                        // per second, once the craft has left it

class Ribbon {
  constructor(scene) {
    const quads = [];
    const W = ACROSS.length;
    for (let r = 0; r < POINTS - 1; r++) for (let j = 0; j < W - 1; j++) {
      const p = r * W + j;
      quads.push(p, p + W, p + 1, p + 1, p + W, p + W + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(POINTS * W * 3), 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(POINTS * W * 3), 3));
    g.setIndex(quads);
    this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    scene.add(this.mesh);
    this.trail = [];                   // newest first: { s, level, at: [[x, y, z] ...] }
    this.S = null;
  }

  update(ship, track, dt) {
    const S = track.sample(ship.s, this.S || (this.S = track.makeSample()));
    const level = ship.finished ? 0 : glowLevel(ship, S, track);
    for (const p of this.trail) p.level *= Math.exp(-dt * FADE * (level > 0 ? 0.35 : 1));
    if (level > 0) {
      const head = crossSection(ship, track, level);
      const next = this.trail[1];
      if (next && head.s - next.s < POINT_GAP) this.trail[0] = head;        // the head moves with the craft until it is a gap ahead
      else this.trail.unshift(head);
      if (this.trail.length > POINTS) this.trail.pop();
    }
    if (this.trail.length && this.trail[0].level < 0.02) this.trail.length = 0;
    this.mesh.visible = this.trail.length > 1;
    if (this.mesh.visible) this.write();
  }

  write() {
    const { position, color } = this.mesh.geometry.attributes;
    let v = 0;
    for (let r = 0; r < POINTS; r++) {
      const p = this.trail[Math.min(r, this.trail.length - 1)];             // spare rows collapse onto the tail
      const bright = p.level * (1 - r / POINTS) * Math.min(1, (r + 1) / 3);
      p.at.forEach((at, j) => {
        position.setXYZ(v, ...at);
        color.setXYZ(v++, ...COLORS.rail.map((c) => c * SHADE[j] * bright));
      });
    }
    position.needsUpdate = color.needsUpdate = true;
  }

  dispose(scene) { scene.remove(this.mesh); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}

/** 0..1: off the road and leaning on a bend. Read from height, as racers online don't report whether they are grounded. */
function glowLevel(ship, S, track) {
  if (S.loop || !S.solid) return 0;
  const air = (ship.y - track.height(S, ship.x) - HOVER - AIRBORNE) / AIRBORNE;
  return Math.max(0, Math.min(1, air)) * Math.min(1, Math.abs(airLean(ship, S)) / FULL_LEAN);
}

/** One slice of the ribbon, square to the craft's belly and a little ahead of it. */
function crossSection(ship, track, level) {
  const t = LEAD / Math.max(ship.vs, 1);
  const s = ship.s + LEAD, x = ship.x + ship.vx * t, y = ship.y + ship.vy * t;
  const cos = Math.cos(ship.roll), sin = Math.sin(ship.roll);
  const at = ACROSS.map((a) => {
    const down = BELOW - CURL * a * a;
    const p = track.worldPos(s, x + cos * a + sin * down, y + sin * a - cos * down);
    return [p.x, p.y, p.z];
  });
  return { s, level, at };
}

/** One ribbon per ship in the race. */
export class BarrierGlow {
  constructor(scene) { this.scene = scene; this.ribbons = new Map(); }

  update(ships, track, dt) {
    for (const ship of ships) {
      if (!this.ribbons.has(ship)) this.ribbons.set(ship, new Ribbon(this.scene));
      this.ribbons.get(ship).update(ship, track, dt);
    }
  }

  clear() {
    for (const ribbon of this.ribbons.values()) ribbon.dispose(this.scene);
    this.ribbons.clear();
  }
}
