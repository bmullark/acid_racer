import * as THREE from 'three';
import { HEX } from './palette.js';

/**
 * The two portal shapes a builder can place (items 'ghost' and 'tablet').
 * Touching one starts the warp burst - see sim/ship.js enterPortal. They are small and off-centre: aim for them.
 * Both are generic arcade shapes: a spooky blue ghost, and a pill with three red diamonds.
 */

const basic = (color, extra = {}) => new THREE.MeshBasicMaterial({ color, ...extra });

/** A bobbing blue ghost: domed head, wavy skirt, big eyes. */
function buildGhost() {
  const g = new THREE.Group();
  const body = basic(HEX.portalGhost);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1.5, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), body);
  dome.position.y = 0.9;
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 1.8, 10, 1, true), basic(HEX.portalGhost, { side: THREE.DoubleSide }));
  g.add(dome, trunk);
  for (let k = 0; k < 4; k++) {                                // the scalloped hem
    const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.7, 4), body);
    const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
    tooth.position.set(Math.cos(a) * 1.0, -1.15, Math.sin(a) * 1.0);
    tooth.rotation.x = Math.PI;
    g.add(tooth);
  }
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 6), basic(0xffffff));
    eye.position.set(side * 0.62, 0.8, 1.15);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.2, 6, 5), basic(0x1a1a8a));
    pupil.position.set(side * 0.62, 0.78, 1.5);
    g.add(eye, pupil);
  }
  return g;
}

/** A white pill with three red diamonds meeting in the middle. */
function buildTablet() {
  const g = new THREE.Group();
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.1, 0.7, 20), basic(0xf4f4f4));
  disc.rotation.x = Math.PI / 2;
  g.add(disc);
  for (let k = 0; k < 3; k++) {
    const diamond = new THREE.Mesh(new THREE.CircleGeometry(0.75, 4).scale(0.62, 1, 1), basic(HEX.portalTablet, { side: THREE.DoubleSide }));
    const a = Math.PI / 2 + (k * Math.PI * 2) / 3;
    diamond.position.set(Math.cos(a) * 0.75, Math.sin(a) * 0.75, 0.42);
    diamond.rotation.z = a - Math.PI / 2;
    g.add(diamond);
  }
  return g;
}

/** The swirling ring that marks "this is a portal". */
function buildHalo() {
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.12, 4, 24), basic(HEX.portalHalo, { fog: false }));
  ring.name = 'halo';
  return ring;
}

export function buildPortal(style) {
  const g = new THREE.Group();
  g.add(style === 'tablet' ? buildTablet() : buildGhost(), buildHalo());
  g.scale.setScalar(0.8);
  return g;
}

/** Face down the track, bob and spin the halo. */
export function animatePortal(group, base, seconds, id) {
  group.position.y = base + Math.sin(seconds * 2.2 + id) * 0.4;
  const halo = group.getObjectByName('halo');
  halo.rotation.z = seconds * 2;
  halo.scale.setScalar(1 + 0.08 * Math.sin(seconds * 6));
}
