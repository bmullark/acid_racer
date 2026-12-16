import * as THREE from 'three';
import { clamp } from '../util/math.js';
import { mixColor } from './palette.js';

const DOME_RADIUS = 3000;
const SUN_DISTANCE = 2500;
const SUN_DIRECTION = new THREE.Vector3(0.25, 0.18, -1).normalize();

/** Gradient dome, a retro striped sun and a star field. All follow the camera. Colours come from a theme. */
export class Sky {
  constructor(scene, theme) {
    this.dome = this.buildDome();
    this.sun = this.buildSun();
    this.stars = this.buildStars();
    this.setTheme(theme);
    scene.add(this.dome, this.sun, this.stars);
  }

  /** Re-colour the dome and sun for a resolved theme (themes.js). */
  setTheme(theme) {
    this.colorAttribute(this.dome.geometry, (y) => {
      const t = clamp(y / DOME_RADIUS, -0.3, 1);
      return t < 0 ? theme.skyGround : mixColor(theme.skyHorizon, theme.skyTop, Math.pow(t, 0.55));
    });
    this.colorAttribute(this.sun.geometry, (y) => mixColor(theme.sunTop, theme.sunBottom, 1 - clamp((y + 260) / 520, 0, 1)));
  }

  colorAttribute(geometry, colourAt) {
    const pos = geometry.attributes.position, col = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) col.set(colourAt(pos.getY(i)), i * 3);
    geometry.setAttribute('color', new THREE.BufferAttribute(col, 3));
  }

  buildDome() {
    const g = new THREE.SphereGeometry(DOME_RADIUS, 16, 10);
    const dome = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
    dome.renderOrder = -10;
    return dome;
  }

  buildSun() {
    const g = new THREE.CircleGeometry(260, 24);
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
