import * as THREE from 'three';
import { createWormholeMaterial, animateWormhole } from './wormhole.js';

const RADIUS = 4.5;
const LENGTH = 80;
const MAX_ALPHA = 0.6;

/**
 * The warp effect: the wormhole light-tube wrapped around the camera for as long
 * as a portal's warp lasts, drawn over the scene so the road streaks through it.
 */
export class WarpTunnel {
  constructor(camera, scene) {
    const geometry = new THREE.CylinderGeometry(RADIUS, RADIUS, LENGTH, 24, 16, true).rotateX(Math.PI / 2).translate(0, 0, -LENGTH / 2);
    const uv = geometry.attributes.uv, along = [];
    for (let i = 0; i < uv.count; i++) along.push(uv.getY(i) * LENGTH, uv.getX(i));
    geometry.setAttribute('aUv', new THREE.Float32BufferAttribute(along, 2));
    this.material = createWormholeMaterial(0);
    this.material.depthTest = false;
    this.mesh = new THREE.Mesh(geometry, this.material);
    this.mesh.renderOrder = 10;
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    camera.add(this.mesh);
    scene.add(camera);                       // a camera's children only render when the camera is in the scene
  }

  /** `level` 0..1 fades the tube in and out. */
  update(level, seconds, beatPulse) {
    this.mesh.visible = level > 0.01;
    if (!this.mesh.visible) return;
    this.material.uniforms.uAlpha.value = MAX_ALPHA * level;
    animateWormhole(this.material, seconds * 1.6, beatPulse);      // streams past faster than a track wormhole
  }
}
