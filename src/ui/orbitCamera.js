import * as THREE from 'three';
import { clamp } from '../util/math.js';

/**
 * Orbit camera for the builder: drag to orbit, shift/right-drag to pan,
 * wheel to zoom. Eases toward a goal point so selection changes glide.
 */
export class OrbitCamera {
  constructor(camera) {
    this.camera = camera;
    this.azimuth = 0.5;
    this.elevation = 0.75;
    this.distance = 170;
    this.target = new THREE.Vector3();
    this.goal = new THREE.Vector3();
  }

  /** Glide toward a world point. */
  lookAt(x, y, z) { this.goal.set(x, y, z); }

  /** Zoom in from the overview when editing a single piece. */
  zoomInFromOverview() {
    if (this.distance > 320) { this.distance = 200; this.elevation = Math.min(this.elevation, 0.8); }
  }

  /** Frame the whole track. */
  frameTrack(track) {
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < track.n; i += 3) {
      const p = [track.px[i], track.py[i], track.pz[i]];
      for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], p[k]); max[k] = Math.max(max[k], p[k]); }
    }
    const centre = new THREE.Vector3((min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2);
    const radius = Math.hypot(max[0] - min[0], max[1] - min[1], max[2] - min[2]) / 2;
    this.target.copy(centre);
    this.goal.copy(centre);
    this.distance = clamp(radius * 2.0 + 40, 80, 1200);
    this.elevation = 0.95;
  }

  /**
   * Wire pointer + wheel input on the canvas.
   * @param {{isActive: () => boolean, onClick: (e: PointerEvent) => void, onHover: (e: PointerEvent) => void}} h
   */
  bind(canvas, h) {
    let drag = null;
    canvas.addEventListener('pointerdown', (e) => {
      if (!h.isActive()) return;
      canvas.setPointerCapture(e.pointerId);
      drag = { x: e.clientX, y: e.clientY, moved: 0, pan: e.button === 2 || e.shiftKey };
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!h.isActive()) return;
      if (!drag) { h.onHover(e); return; }
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      drag.x = e.clientX; drag.y = e.clientY; drag.moved += Math.abs(dx) + Math.abs(dy);
      if (drag.pan) this.pan(dx, dy);
      else { this.azimuth -= dx * 0.008; this.elevation = clamp(this.elevation + dy * 0.008, 0.08, 1.5); }
    });
    canvas.addEventListener('pointerup', (e) => {
      if (!h.isActive() || !drag) return;
      if (drag.moved < 5 && !drag.pan) h.onClick(e);          // a click, not a drag
      drag = null;
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('wheel', (e) => {
      if (!h.isActive()) return;
      e.preventDefault();
      this.distance = clamp(this.distance * Math.exp(e.deltaY * 0.0012), 25, 1200);
    }, { passive: false });
  }

  pan(dx, dy) {
    const right = new THREE.Vector3().setFromMatrixColumn(this.camera.matrixWorld, 0);
    const up = new THREE.Vector3().setFromMatrixColumn(this.camera.matrixWorld, 1);
    const k = this.distance * 0.0016;
    this.target.addScaledVector(right, -dx * k).addScaledVector(up, dy * k);
    this.goal.copy(this.target);
  }

  /** Ease toward the goal and place the camera. */
  update(dt) {
    this.target.lerp(this.goal, 1 - Math.exp(-dt * 6));
    const c = this.camera, r = this.distance;
    c.position.set(
      this.target.x + r * Math.cos(this.elevation) * Math.sin(this.azimuth),
      this.target.y + r * Math.sin(this.elevation),
      this.target.z + r * Math.cos(this.elevation) * Math.cos(this.azimuth));
    c.lookAt(this.target);
    c.fov = 55;
    c.updateProjectionMatrix();
  }
}
