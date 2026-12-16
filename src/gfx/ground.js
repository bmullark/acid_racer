import * as THREE from 'three';
import { HEX } from './palette.js';

const GRID = 80;

/** A big neon grid far below the track. */
export function buildGround(track) {
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (let i = 0; i < track.n; i++) {
    minX = Math.min(minX, track.px[i]); maxX = Math.max(maxX, track.px[i]);
    minZ = Math.min(minZ, track.pz[i]); maxZ = Math.max(maxZ, track.pz[i]);
  }
  const cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2;
  const half = Math.max(1600, Math.max(maxX - minX, maxZ - minZ) / 2 + 1200);
  const y = track.minY - 45;
  const x0 = Math.floor((cx - half) / GRID) * GRID;
  const z0 = Math.floor((cz - half) / GRID) * GRID;
  const pos = [];
  for (let k = 0; k * GRID <= half * 2; k++) {
    const x = x0 + k * GRID, z = z0 + k * GRID;
    pos.push(x, y, cz - half, x, y, cz + half);
    pos.push(cx - half, y, z, cx + half, y, z);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const grid = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: HEX.groundGrid }));
  grid.frustumCulled = false;
  return grid;
}
