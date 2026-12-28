import * as THREE from 'three';
import { HEX } from './palette.js';
import { DESIGNS } from './shipDesigns.js';
import { clamp } from '../util/math.js';

/**
 * A low-poly craft in one of the designs of shipDesigns.js (`look.design`, the classic dart by default),
 * with an exhaust flame (a second flame hangs off the first for twin-engined designs) and a blob shadow.
 */
export function createShipMesh(color, accent = 0xffffff, look = {}) {
  const group = new THREE.Group();
  const design = (DESIGNS[look.design] ?? DESIGNS.dart)(group, color, accent, look);
  if (!design.scaled) group.scale.set(look.width ?? 1, 1, look.length ?? 1);

  const flameMaterial = new THREE.MeshBasicMaterial({ color: HEX.flame, fog: false });
  const cone = () => new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.8, 4).rotateX(Math.PI / 2), flameMaterial);
  const [first, ...others] = design.flameX;
  const flame = cone();
  flame.position.x = first;
  for (const x of others) { const extra = cone(); extra.position.x = x - first; flame.add(extra); }
  group.add(flame);

  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 4.2).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.5, depthWrite: false }));
  return { group, shadow, flame, flameZ: design.flameZ };
}

/** Copy a ship's simulated state onto its mesh. */
export function placeShipMesh(mesh, ship, track) {
  const p = track.worldPos(ship.s, ship.x, ship.y);
  mesh.group.position.set(p.x, p.y, p.z);
  mesh.group.rotation.set(ship.pitch, ship.heading, ship.roll + ship.spin, 'YXZ');

  const S = track.sample(ship.s);
  if (S.loop) { mesh.group.rotateY(ship.slip); mesh.group.rotateZ(ship.tilt); }        // there the angles above are the road's: turn and lean on it
  mesh.shadow.visible = !S.loop && !track.inGap(ship.s, ship.x);
  const sp = track.worldPos(ship.s, ship.x, S.solid ? track.height(S, ship.x) + 0.1 : -1e4);
  mesh.shadow.position.set(sp.x, sp.y, sp.z);
  mesh.shadow.rotation.set(Math.atan(S.slope), S.yaw, Math.atan(track.dhdx(S, ship.x)), 'YXZ');
  mesh.shadow.scale.setScalar(clamp(1 - (ship.y - (sp.y + 1.2)) / 14, 0.15, 1));

  const flame = 0.6 + ship.boostEnv * 1.8 + (ship.finished ? -0.4 : 0);
  mesh.flame.scale.set(1, 1, flame);
  mesh.flame.position.z = mesh.flameZ + flame * 0.9;
  mesh.flame.material.color.setHex(ship.boostEnv > 0.05 ? HEX.flameBoost : HEX.flame);
}
