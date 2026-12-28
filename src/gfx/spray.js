import * as THREE from 'three';

const POOL = 2600;
const GRAVITY = 17;
const DRAG = 1.1;

/** Soft round flecks sized in world units, so a plume is thick up close and fine in the distance. */
const VERTEX = `
  attribute vec3 tint;
  attribute float size;
  attribute float alpha;
  uniform float halfHeight;
  varying vec3 vTint;
  varying float vAlpha;
  void main() {
    vec4 eye = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * eye;
    gl_PointSize = clamp(size * projectionMatrix[1][1] * halfHeight / max(0.1, -eye.z), 1.0, halfHeight * 0.12);
    vTint = tint;
    vAlpha = alpha;
  }`;
const FRAGMENT = `
  varying vec3 vTint;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    float a = vAlpha * (1.0 - smoothstep(0.35, 1.0, d));
    if (a < 0.02) discard;
    gl_FragColor = vec4(vTint, a);
  }`;

/** The plume a sliding craft throws up, like snow off a board: a pool of flecks that fly, fall, spread and fade. One draw call. */
export class Spray {
  constructor(scene) {
    this.next = 0;
    this.live = 0;                          // seconds until the last fleck is gone: nothing to do or draw at 0
    this.vel = new Float32Array(POOL * 3);
    this.age = new Float32Array(POOL);
    this.life = new Float32Array(POOL);     // 0 = free
    this.born = new Float32Array(POOL);     // size at birth
    this.solid = new Float32Array(POOL);    // opacity at birth
    const g = this.geometry = new THREE.BufferGeometry();
    for (const [name, width] of [['position', 3], ['tint', 3], ['size', 1], ['alpha', 1]]) g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(POOL * width), width));
    const material = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: { halfHeight: { value: 1 } }, transparent: true, depthWrite: false });
    this.points = new THREE.Points(g, material);
    this.points.frustumCulled = false;
    this.points.visible = false;
    const buffer = new THREE.Vector2();
    this.points.onBeforeRender = (renderer) => { material.uniforms.halfHeight.value = renderer.getDrawingBufferSize(buffer).y / 2; };
    scene.add(this.points);
  }

  emit(x, y, z, vx, vy, vz, color, size, life, opacity = 0.9) {
    const k = this.next;
    this.next = (k + 1) % POOL;
    const { position, tint } = this.geometry.attributes;
    position.setXYZ(k, x, y, z);
    tint.setXYZ(k, color[0], color[1], color[2]);
    this.vel.set([vx, vy, vz], k * 3);
    this.age[k] = 0;
    this.life[k] = life;
    this.born[k] = size;
    this.solid[k] = opacity;
    this.live = Math.max(this.live, life);
  }

  update(dt) {
    this.points.visible = this.live > 0;
    if (this.live <= 0) return;
    this.live -= dt;
    const { position, tint, size, alpha } = this.geometry.attributes;
    const { vel, age, life, born, solid } = this;
    const at = position.array, drag = Math.exp(-dt * DRAG);
    for (let k = 0; k < POOL; k++) {
      if (life[k] === 0) continue;
      age[k] += dt;
      const t = age[k] / life[k];
      if (t >= 1) { life[k] = 0; alpha.array[k] = 0; continue; }
      const v = k * 3;
      vel[v] *= drag; vel[v + 1] = vel[v + 1] * drag - GRAVITY * dt; vel[v + 2] *= drag;
      at[v] += vel[v] * dt; at[v + 1] += vel[v + 1] * dt; at[v + 2] += vel[v + 2] * dt;
      size.array[k] = born[k] * (1 + t * 1.6);
      alpha.array[k] = solid[k] * (1 - t * t);
    }
    position.needsUpdate = tint.needsUpdate = size.needsUpdate = alpha.needsUpdate = true;
  }
}
