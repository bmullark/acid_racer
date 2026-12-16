import * as THREE from 'three';
import { HEX } from './palette.js';

function checkerTexture() {
  const c = document.createElement('canvas');
  c.width = 32; c.height = 8;
  const g = c.getContext('2d');
  for (let y = 0; y < 2; y++) for (let x = 0; x < 8; x++) {
    g.fillStyle = (x + y) & 1 ? '#fff' : '#111';
    g.fillRect(x * 4, y * 4, 4, 4);
  }
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter;
  return t;
}

function buildGate(track, s, finish) {
  const S = track.sample(s);
  const group = new THREE.Group();
  const color = finish ? HEX.gateFinish : HEX.gateStart;
  const post = new THREE.Mesh(new THREE.BoxGeometry(1.2, 12, 1.2), new THREE.MeshBasicMaterial({ color }));
  const left = post.clone(), right = post.clone();
  left.position.set(-(S.halfW + 1), 6, 0);
  right.position.set(S.halfW + 1, 6, 0);
  const topMaterial = finish ? new THREE.MeshBasicMaterial({ map: checkerTexture() }) : new THREE.MeshBasicMaterial({ color });
  const top = new THREE.Mesh(new THREE.BoxGeometry(S.halfW * 2 + 3, 2.4, 1.2), topMaterial);
  top.position.set(0, 12, 0);
  group.add(left, right, top);
  group.position.set(S.x, S.y, S.z);
  group.rotation.y = S.yaw;
  return group;
}

/** Start gate near the grid and the chequered finish gate. */
export function buildGates(track, parent) {
  parent.add(buildGate(track, 3, false), buildGate(track, track.length, true));
}
