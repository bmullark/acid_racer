import * as THREE from 'three';
import { OBSTACLE_HEIGHT } from '../sim/constants.js';
import { HEX } from './palette.js';

/** One box per gauntlet obstacle, resting on the road. Returns the groups in track.obstacles order. */
export function buildObstacleMeshes(track, parent) {
  const geometry = new THREE.BoxGeometry(4, OBSTACLE_HEIGHT, 4);
  const edges = new THREE.EdgesGeometry(geometry);
  return track.obstacles.map((o) => {
    const S = track.sample(o.s);
    const group = new THREE.Group();
    group.add(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color: HEX.obstacle })));
    group.add(new THREE.LineSegments(edges, new THREE.LineBasicMaterial({ color: HEX.obstacleEdge })));
    const p = track.worldPos(o.s, o.x, track.height(S, o.x) + OBSTACLE_HEIGHT / 2);
    group.position.set(p.x, p.y, p.z);
    group.rotation.y = S.yaw;
    parent.add(group);
    return group;
  });
}

/** Hide obstacles that were just hit; count their respawn timer down. */
export function updateObstacleMeshes(track, meshes, dt) {
  meshes.forEach((g, i) => {
    const o = track.obstacles[i];
    if (o.hitT > 0) { o.hitT -= dt; g.visible = false; } else g.visible = true;
  });
}
