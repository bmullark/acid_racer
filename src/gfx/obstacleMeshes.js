import * as THREE from 'three';
import { OBSTACLE_HEIGHT } from '../sim/constants.js';
import { HEX } from './palette.js';
import { buildFence } from './fenceMesh.js';

/**
 * Obstacle meshes. Each obstacle gets its mesh on `obstacle.mesh`, so obstacles that appear
 * mid-race (rhythm hurdles) can be inserted into the sorted list freely.
 * Kinds: gauntlet box (default), `hurdle` (a fence across the road: hop it, see fenceMesh.js).
 */
function buildBlock(track, o) {
  const S = track.sample(o.s);
  const geometry = new THREE.BoxGeometry(4, OBSTACLE_HEIGHT, 4);
  const group = new THREE.Group();
  group.add(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color: HEX.obstacle })));
  group.add(new THREE.LineSegments(new THREE.EdgesGeometry(geometry), new THREE.LineBasicMaterial({ color: HEX.obstacleEdge })));
  const p = track.worldPos(o.s, o.x, track.height(S, o.x) + OBSTACLE_HEIGHT / 2);
  group.position.set(p.x, p.y, p.z);
  group.rotation.y = S.yaw;
  return group;
}

export function buildObstacleMesh(track, o, parent) {
  o.mesh = o.kind === 'hurdle' ? buildFence(track, o) : buildBlock(track, o);
  parent.add(o.mesh);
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
