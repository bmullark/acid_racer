import * as THREE from 'three';
import { clamp } from '../util/math.js';
import { mixColor } from './palette.js';

const DOME_RADIUS = 3000;
const SUN_DISTANCE = 2500;
const SUN_DIRECTION = new THREE.Vector3(0.25, 0.18, -1).normalize();

/** Gradient dome, a retro striped sun and a star field. All follow the camera. */
export class Sky {
  constructor(scene) {
    this.dome = this.buildDome();
    this.sun = this.buildSun();
    this.stars = this.buildStars();
    scene.add(this.dome, this.sun, this.stars);
  }

  buildDome() {
    const g = new THREE.SphereGeometry(DOME_RADIUS, 16, 10);
    const pos = g.attributes.position, col = [];
    for (let i = 0; i < pos.count; i++) {
      const t = clamp(pos.getY(i) / DOME_RADIUS, -0.3, 1);
      const c = t < 0 ? [0.1, 0.0, 0.22] : mixColor([0.55, 0.06, 0.45], [0.03, 0.0, 0.14], Math.pow(t, 0.55));
      col.push(c[0], c[1], c[2]);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const dome = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
    dome.renderOrder = -10;
    return dome;
  }

  buildSun() {
    const g = new THREE.CircleGeometry(260, 24);
    const pos = g.attributes.position, col = [];
    for (let i = 0; i < pos.count; i++) {
      const t = clamp((pos.getY(i) + 260) / 520, 0, 1);
      const c = mixColor([1.0, 0.1, 0.6], [1.0, 0.95, 0.2], 1 - t);
      col.push(c[0], c[1], c[2]);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const sun = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, depthWrite: false }));
    sun.renderOrder = -9;
    return sun;
  }

  buildStars() {
    const n = 500, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const theta = Math.random() * Math.PI * 2, phi = Math.acos(Math.random() * 0.9 + 0.1);
      pos[i * 3] = 2800 * Math.sin(phi) * Math.cos(theta);
      pos[i * 3 + 1] = 2800 * Math.cos(phi);
      pos[i * 3 + 2] = 2800 * Math.sin(phi) * Math.sin(theta);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const stars = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 2, sizeAttenuation: false, fog: false }));
    stars.renderOrder = -8;
    return stars;
  }

  /** Keep everything centred on the camera so it never gets closer. */
  follow(cameraPosition) {
    this.dome.position.copy(cameraPosition);
    this.stars.position.copy(cameraPosition);
    this.sun.position.copy(cameraPosition).addScaledVector(SUN_DIRECTION, SUN_DISTANCE);
    this.sun.lookAt(cameraPosition);
  }
}
