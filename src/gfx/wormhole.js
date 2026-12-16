import * as THREE from 'three';
import { STEP } from '../sim/constants.js';
import { ZONE_IDS } from '../sim/zones.js';

const RING_SEGMENTS = 28;
const ROOF_HEIGHT = 8.5;

const VERTEX = `
  attribute vec2 aUv; varying vec2 vUv;
  void main() { vUv = aUv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

// vUv.x = distance along the track, vUv.y = angle around the roof (0..1)
const FRAGMENT = `
  uniform float uTime, uBeat, uAlpha; varying vec2 vUv;
  void main() {
    float s = vUv.x, a = vUv.y;
    float ring = smoothstep(0.80, 1.0, fract(s * 0.07 + uTime * 1.3));          // rings rush at you
    float spoke = smoothstep(0.93, 1.0, fract(a * 16.0));
    float dash = step(0.55, fract(s * 0.045 + uTime * 3.2 + a * 9.0));          // warp streaks
    float streak = smoothstep(0.90, 1.0, fract(a * 23.0 + 0.5)) * dash;
    float hue = fract(s * 0.003 + uTime * 0.12 + a * 0.35);
    vec3 rgb = 0.5 + 0.5 * cos(6.2831 * (hue + vec3(0.0, 0.33, 0.67)));
    vec3 col = vec3(0.04, 0.0, 0.12) + rgb * (ring * 0.95 + spoke * 0.3 + streak * 0.85 + 0.07);
    col += rgb * uBeat * 0.3;
    gl_FragColor = vec4(col, uAlpha);
  }`;

/** The animated warp-light material shared by every wormhole tube. */
export function createWormholeMaterial(alpha) {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uBeat: { value: 0 }, uAlpha: { value: alpha } },
    transparent: true, side: THREE.DoubleSide, depthWrite: alpha >= 1,
    vertexShader: VERTEX, fragmentShader: FRAGMENT,
  });
}

/** Ghost the roof in the builder (so you can see the track inside); solid in the race. */
export function setWormholeOpacity(material, alpha) {
  material.uniforms.uAlpha.value = alpha;
  material.depthWrite = alpha >= 1;
}

export function animateWormhole(material, seconds, beatPulse) {
  material.uniforms.uTime.value = seconds;
  material.uniforms.uBeat.value = beatPulse;
}

/** A closed roof over every contiguous run of 'worm' zone track. */
export function buildWormholes(track, material, parent) {
  const wormId = ZONE_IDS.indexOf('worm');
  const inTube = (i) => track.zone[i] === wormId && track.solid[i];
  let i = 0;
  while (i < track.n) {
    if (!inTube(i)) { i++; continue; }
    let j = i;
    while (j + 1 < track.n && inTube(j + 1)) j++;
    parent.add(buildTube(track, i, j + 1, material));
    i = j + 1;
  }
}

/** Half-ellipse roof from the left road edge over to the right, for samples a..b. */
function buildTube(track, a, b, material) {
  const K = RING_SEGMENTS;
  const pos = [], uv = [], idx = [];
  for (let i = a; i <= b; i++) {
    const hwL = track.halfWL[i], hwR = track.halfWR[i];
    const cx = track.px[i], cz = track.pz[i], yaw = track.yaw[i];
    const rx = Math.cos(yaw), rz = -Math.sin(yaw);
    const yL = track.heightAt(i, -hwL), yR = track.heightAt(i, hwR);
    const half = (hwL + hwR) / 2, centre = (hwR - hwL) / 2;
    const roof = ROOF_HEIGHT + Math.max(0, Math.max(yL, yR) - track.py[i]) * 0.6;
    for (let k = 0; k <= K; k++) {
      const th = (Math.PI * k) / K, c = Math.cos(th);
      const x = centre + half * c;
      const y = yR + ((yL - yR) * (1 - c)) / 2 + Math.sin(th) * roof + 0.8;
      pos.push(cx + rx * x, y, cz + rz * x);
      uv.push(i * STEP, k / K);
    }
  }
  const W = K + 1;
  for (let r = 0; r < b - a; r++) for (let k = 0; k < K; k++) {
    const p = r * W + k, q = (r + 1) * W + k;
    idx.push(p, q, p + 1, p + 1, q, q + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aUv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  const mesh = new THREE.Mesh(g, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  return mesh;
}
