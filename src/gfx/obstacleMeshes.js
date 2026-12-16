import * as THREE from 'three';
import { OBSTACLE_HEIGHT } from '../sim/constants.js';
import { HEX } from './palette.js';

/**
 * Obstacle meshes. Each obstacle gets its mesh on `obstacle.mesh`, so obstacles that appear
 * mid-race (rhythm hurdles and slalom cones) can be inserted into the sorted list freely.
 * Kinds: gauntlet box (default), `hurdle` (a low bar across the road: hop it), `cone` (slalom pylon).
 */
const hazard = () => new THREE.MeshBasicMaterial({ color: HEX.obstacle });
const trim = () => new THREE.LineBasicMaterial({ color: HEX.obstacleEdge });

function shapeFor(o, track, S) {
  if (o.kind === 'hurdle') {
    const width = S.halfWL + S.halfWR;
    return { geometry: new THREE.BoxGeometry(width, o.height, 0.9), lift: o.height / 2, material: new THREE.MeshBasicMaterial({ color: HEX.hurdle }) };
  }
  if (o.kind === 'cone') return { geometry: new THREE.ConeGeometry(1.7, OBSTACLE_HEIGHT, 6), lift: OBSTACLE_HEIGHT / 2, material: hazard() };
  return { geometry: new THREE.BoxGeometry(4, OBSTACLE_HEIGHT, 4), lift: OBSTACLE_HEIGHT / 2, material: hazard() };
}

export function buildObstacleMesh(track, o, parent) {
  const S = track.sample(o.s);
  const { geometry, lift, material } = shapeFor(o, track, S);
  const group = new THREE.Group();
  group.add(new THREE.Mesh(geometry, material));
  group.add(new THREE.LineSegments(new THREE.EdgesGeometry(geometry), trim()));
  const x = o.kind === 'hurdle' ? (S.halfWR - S.halfWL) / 2 : o.x;
  const p = track.worldPos(o.s, x, track.height(S, x) + lift);
  group.position.set(p.x, p.y, p.z);
  group.rotation.set(0, S.yaw, o.kind === 'hurdle' ? Math.atan(track.dhdx(S, 0)) : 0, 'YXZ');
  parent.add(group);
  o.mesh = group;
  return group;
}

/** Meshes for every obstacle the track was built with. */
export function buildObstacleMeshes(track, parent) {
  for (const o of track.obstacles) buildObstacleMesh(track, o, parent);
}

/** Hide obstacles that were just hit; count their respawn timer down (rhythm ones stay gone). */
export function updateObstacleMeshes(track, dt) {
  for (const o of track.obstacles) {
    if (!o.mesh) continue;
    if (o.hitT > 0) { if (!o.dynamic) o.hitT -= dt; o.mesh.visible = false; } else o.mesh.visible = true;
  }
}

/** Remove spawned obstacles the player has left behind. */
export function pruneObstacles(track, parent, playerS) {
  for (let i = track.obstacles.length - 1; i >= 0; i--) {
    const o = track.obstacles[i];
    if (!o.dynamic || o.s > playerS - 14) continue;
    parent.remove(o.mesh);
    o.mesh.traverse((m) => { m.geometry?.dispose(); m.material?.dispose?.(); });
    track.obstacles.splice(i, 1);
  }
}
