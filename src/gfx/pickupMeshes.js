import * as THREE from 'three';
import { HEX } from './palette.js';
import { buildPortal, animatePortal } from './portalMeshes.js';

/**
 * Meshes for the track's collectables: spinning orbs, flashing wall pads and
 * the pint of Guinness and the portals (see portalMeshes.js). `buildPickupMeshes` returns [{ group, pickup, baseY }];
 * `animatePickupMeshes` hides collected ones and animates the rest.
 */

function buildOrb() {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.9, 0), new THREE.MeshBasicMaterial({ color: HEX.orb })));
  return g;
}

function buildWallPad() {
  const geometry = new THREE.BoxGeometry(5, 0.25, 7);
  const g = new THREE.Group();
  g.add(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color: HEX.wallPad })));
  g.add(new THREE.LineSegments(new THREE.EdgesGeometry(geometry), new THREE.LineBasicMaterial({ color: HEX.wallPadEdge })));
  return g;
}

/** Black glass, ruby glow, creamy head and a gold ring. */
function buildPint() {
  const g = new THREE.Group();
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.65, 2.3, 8), new THREE.MeshBasicMaterial({ color: HEX.pintGlass }));
  const ruby = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.55, 1.7, 8), new THREE.MeshBasicMaterial({ color: HEX.pintRuby }));
  ruby.position.y = -0.1;
  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.97, 0.95, 0.55, 8), new THREE.MeshBasicMaterial({ color: HEX.pintHead }));
  head.position.y = 1.4;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.1, 4, 14), new THREE.MeshBasicMaterial({ color: HEX.pintRing }));
  ring.rotation.x = Math.PI / 2;
  g.add(glass, ruby, head, ring);
  g.scale.setScalar(1.25);
  return g;
}

/** A flat hex pad lying on the road: the snare "tap". */
function buildTap() {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.9, 0.25, 6), new THREE.MeshBasicMaterial({ color: HEX.tap })));
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.3, 6), new THREE.MeshBasicMaterial({ color: 0xffffff })));
  return g;
}

/** A small green orb for a hat. */
function buildHatOrb() {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.85, 0), new THREE.MeshBasicMaterial({ color: HEX.hatOrb })));
  return g;
}

/** A big orange orb for the bass, with a ring. */
function buildSubOrb() {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.IcosahedronGeometry(1.5, 1), new THREE.MeshBasicMaterial({ color: HEX.subOrb })));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.12, 4, 16), new THREE.MeshBasicMaterial({ color: 0xffd9a0 }));
  ring.rotation.x = Math.PI / 2;
  g.add(ring);
  return g;
}

/** A spinning gem for a note of the melody. */
function buildNote() {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.OctahedronGeometry(1.0, 0), new THREE.MeshBasicMaterial({ color: HEX.note })));
  return g;
}

const MESHES = { orb: buildOrb, wallpad: buildWallPad, pint: buildPint, tap: buildTap, note: buildNote, hat: buildHatOrb, sub: buildSubOrb };

/** The mesh for one pickup, placed on the track. Returns { group, pickup, baseY }. */
export function buildPickupMesh(track, q, parent) {
  const S = track.sample(q.s);
  const group = q.kind === 'portal' ? buildPortal(q.style) : MESHES[q.kind]();
  const p = track.worldPos(q.s, q.x, 0);
  p.y = track.height(S, q.x) + (q.kind === 'wallpad' ? 0.25 : q.h);
  group.position.set(p.x, p.y, p.z);
  group.rotation.order = 'YXZ';
  group.rotation.y = S.yaw;
  if (q.kind === 'wallpad' || q.kind === 'tap') group.rotation.z = Math.atan(track.dhdx(S, q.x));     // lie flat on the road / wall
  parent.add(group);
  return { group, pickup: q, baseY: p.y };
}

export function buildPickupMeshes(track, parent) {
  return track.pickups.map((q) => buildPickupMesh(track, q, parent));
}

export function animatePickupMeshes(meshes, collected, dt, seconds, songBeat = 0) {
  for (const { group, pickup: q, baseY } of meshes) {
    const got = collected && collected.has(q.id);
    group.visible = !got;
    if (got) continue;
    if (q.kind === 'orb') { group.rotation.y += dt * 3; group.position.y = baseY + Math.sin(seconds * 3 + q.id) * 0.3; }
    else if (q.kind === 'portal') animatePortal(group, baseY, seconds, q.id);
    else if (PULSING.has(q.kind)) pulseOnBeat(group, q, baseY, songBeat, seconds);
    else if (q.kind === 'pint') { group.rotation.y += dt * 2.2; group.position.y = baseY + Math.sin(seconds * 2.5 + q.id) * 0.35; }
    else group.children[0].material.color.setHex(Math.floor(seconds * 6) & 1 ? HEX.wallPad : HEX.wallPadAlt);
  }
}

const PULSING = new Set(['tap', 'note', 'hat', 'sub']);

/** Rhythm pickups swell as the song reaches their beat and bob until then. */
function pulseOnBeat(group, q, baseY, songBeat, seconds) {
  const near = Math.exp(-Math.abs(songBeat - q.beat) * 3);
  group.scale.setScalar(1 + 0.45 * near);
  if (q.kind !== 'tap') { group.rotation.y += 0.05; group.position.y = baseY + Math.sin(seconds * 3 + q.id) * 0.25; }
}
