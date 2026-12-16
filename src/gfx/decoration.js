import * as THREE from 'three';
import { ZONES, ZONE_IDS } from '../sim/zones.js';

const SUPPORT_COLOR = [0.28, 0.1, 0.5];
const STRUT_COLOR = [0.2, 0.08, 0.4];

/**
 * Wireframe scenery in one LineSegments object: support pillars and struts
 * under the road, plus the gate outlines that mark tunnel / riser / echo zones.
 * (Wormholes have their own solid tube - see wormhole.js.)
 */
export function buildDecoration(track) {
  const pos = [], col = [];
  const segment = (a, b, c) => { pos.push(...a, ...b); col.push(...c, ...c); };
  const groundY = track.minY - 45;

  for (let i = 0; i < track.n - 1; i += 5) {
    if (!track.solid[i] || track.loop[i]) continue;                                // no pillars through a loop
    const cx = track.px[i], cy = track.py[i], cz = track.pz[i], yaw = track.yaw[i];
    const rx = Math.cos(yaw), rz = -Math.sin(yaw);
    const halfW = Math.min(track.halfWL[i], track.halfWR[i]);
    const at = (x, y) => [cx + rx * x, y, cz + rz * x];
    const surface = (x) => track.heightAt(i, x);

    segment(at(0, cy - 0.4), at(0, groundY), SUPPORT_COLOR);                       // centre pillar
    if (i % 20 === 0) {                                                            // cross struts
      for (const side of [-1, 1]) segment(at(side * halfW * 0.9, surface(side * halfW * 0.9)), at(0, cy - 0.4), STRUT_COLOR);
    }

    const zoneId = track.zone[i];
    if (zoneId === 0) continue;
    const zoneName = ZONE_IDS[zoneId];
    const base = ZONES[zoneName].color;
    const color = base.map((c) => Math.min(1, c + 0.1));
    const gate = { segment, at, surface, halfW, color, i };
    if (zoneName === 'tunnel') tunnelArch(gate);
    else if (zoneName === 'hype') riserFrame(gate);
    else if (zoneName === 'echo') echoChevron(gate);
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const lines = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true }));
  lines.frustumCulled = false;
  return lines;
}

/** Open half-circle arch over the road. */
function tunnelArch({ segment, at, surface, halfW, color }) {
  const N = 12;
  let prev = null;
  for (let k = 0; k <= N; k++) {
    const th = Math.PI * (k / N);
    const x = Math.cos(th) * halfW;
    const p = at(x, surface(x) + Math.sin(th) * 9);
    if (prev) segment(prev, p, color);
    prev = p;
  }
}

/** Square gate frame. */
function riserFrame({ segment, at, surface, halfW, color }) {
  const top = Math.max(surface(-halfW), surface(halfW)) + 8;
  segment(at(-halfW, surface(-halfW)), at(-halfW, top), color);
  segment(at(halfW, surface(halfW)), at(halfW, top), color);
  segment(at(-halfW, top), at(halfW, top), color);
}

/** Chevron every 10 samples. */
function echoChevron({ segment, at, surface, halfW, color, i }) {
  if (i % 10 !== 0) return;
  const top = (surface(-halfW) + surface(halfW)) / 2 + 7;
  segment(at(-halfW, surface(-halfW)), at(0, top), color);
  segment(at(0, top), at(halfW, surface(halfW)), color);
}
