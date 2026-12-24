import * as THREE from 'three';
import { clamp } from '../util/math.js';
import { bindPointerGestures } from './pointerGestures.js';
import { framePoints } from './framing.js';

const FOV = 55;
const DISTANCE = [25, 9000];       // the longest shipped track needs 8300 on a tall phone; the camera draws 15000

/**
 * Orbit camera for the builder: drag to orbit, shift/right-drag to pan,
 * wheel to zoom; on a touchscreen two fingers pan and zoom. Eases toward a goal point so selection changes glide.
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

  /** Frame the whole track, in the middle `fill` of the view. */
  frameTrack(track, fill) {
    const points = [];
    for (let i = 0; i < track.n; i += 3) points.push([track.px[i], track.py[i], track.pz[i]]);
    this.elevation = 0.95;
    const { centre, azimuth, distance } = framePoints(points, { elevation: this.elevation, fov: FOV * Math.PI / 180, aspect: this.camera.aspect, fill });
    this.target.set(...centre);
    this.goal.copy(this.target);
    this.azimuth = azimuth;
    this.distance = clamp(distance, 80, DISTANCE[1]);
  }

  zoom(scale) { this.distance = clamp(this.distance / scale, ...DISTANCE); }

  /**
   * Wire pointer + wheel input on the canvas.
   * @param {{isActive: () => boolean, onClick: (e: PointerEvent) => void, onHover: (e: PointerEvent) => void}} h
   */
  bind(canvas, h) {
    bindPointerGestures(canvas, {
      isActive: h.isActive,
      onHover: h.onHover,
      onTap: (e) => { if (e.button !== 2 && !e.shiftKey) h.onClick(e); },
      onDrag: (dx, dy, e) => {
        if (e.shiftKey || e.buttons & 2) this.pan(dx, dy);
        else { this.azimuth -= dx * 0.008; this.elevation = clamp(this.elevation + dy * 0.008, 0.08, 1.5); }
      },
      onPinch: ({ scale, dx, dy }) => { this.zoom(scale); this.pan(dx, dy); },
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('wheel', (e) => {
      if (!h.isActive()) return;
      e.preventDefault();
      this.zoom(Math.exp(-e.deltaY * 0.0012));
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
    c.fov = FOV;
    c.updateProjectionMatrix();
  }
}
