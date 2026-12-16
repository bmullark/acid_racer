import * as THREE from 'three';
import { HEX } from './palette.js';
import { clamp } from '../util/math.js';

/** A low-poly craft: arrow body, two wings, tail fins and an exhaust flame, plus a blob shadow. */
export function createShipMesh(color, accent = 0xffffff, look = {}) {
  const group = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.ConeGeometry(1.1, 4.2, 4).rotateX(-Math.PI / 2).rotateZ(Math.PI / 4),
    new THREE.MeshLambertMaterial({ color, flatShading: true }));
  body.scale.set(1.15 * (look.width ?? 1), 0.45, look.length ?? 1);
  group.add(body);

  const accentMaterial = new THREE.MeshLambertMaterial({ color: accent, flatShading: true });
  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.12, 1.5), accentMaterial);
    wing.position.set(side * 1.35 * (look.width ?? 1), -0.1, 0.8);
    wing.rotation.set(0, side * -0.45, side * 0.1);
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.7, 0.9), accentMaterial);
    fin.position.set(side * 0.95, 0.35, 1.4);
    group.add(wing, fin);
  }

  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.8, 4).rotateX(Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: HEX.flame, fog: false }));
  flame.position.set(0, 0, 2.7);
  group.add(flame);

  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 4.2).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.5, depthWrite: false }));
  return { group, shadow, flame };
}

/** Copy a ship's simulated state onto its mesh. */
export function placeShipMesh(mesh, ship, track) {
  const p = track.worldPos(ship.s, ship.x, ship.y);
  mesh.group.position.set(p.x, p.y, p.z);
  mesh.group.rotation.set(ship.pitch, ship.heading, ship.roll + ship.spin, 'YXZ');

  const S = track.sample(ship.s);
  mesh.shadow.visible = !S.loop;
  const sp = track.worldPos(ship.s, ship.x, S.solid ? track.height(S, ship.x) + 0.1 : -1e4);
  mesh.shadow.position.set(sp.x, sp.y, sp.z);
  mesh.shadow.rotation.set(Math.atan(S.slope), S.yaw, Math.atan(track.dhdx(S, ship.x)), 'YXZ');
  mesh.shadow.scale.setScalar(clamp(1 - (ship.y - (sp.y + 1.2)) / 14, 0.15, 1));

  const flame = 0.6 + ship.boostEnv * 1.8 + (ship.finished ? -0.4 : 0);
  mesh.flame.scale.set(1, 1, flame);
  mesh.flame.position.z = 2.2 + flame * 0.9;
  mesh.flame.material.color.setHex(ship.boostEnv > 0.05 ? HEX.flameBoost : HEX.flame);
}
