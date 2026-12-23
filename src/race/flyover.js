import * as THREE from 'three';

const SECONDS = 5.5;          // the whole intro, real seconds
const OVERVIEW = 0.5;         // the first half circles high over the circuit; the rest swoops down to the grid
const ORBIT = 0.9;            // radians the overview turns through
const FAR = 4500;             // the camera's far plane is 5000: the overview stays inside it on the biggest circuits

const ease = (k) => k * k * (3 - 2 * k);

/**
 * The race intro: a quick aerial look at the whole circuit, then a swoop down onto the chase camera behind the
 * player on the grid. It eases into the chase camera's own pose (CameraRig has already placed the camera this
 * frame), so the hand-over to the countdown has no jump. Any key or tap skips it.
 */
export class Flyover {
  constructor(world) {
    this.world = world;
    this.t = SECONDS;
    this.skip = () => { this.t = SECONDS; };
    this.aerial = new THREE.Vector3();
    this.aerialTurn = new THREE.Quaternion();
    this.end = { position: new THREE.Vector3(), turn: new THREE.Quaternion(), fov: 66 };
  }

  get active() { return this.t < SECONDS; }

  start(track) {
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity, sumY = 0, count = 0;
    for (let i = 0; i < track.n; i += 10) {
      minX = Math.min(minX, track.px[i]); maxX = Math.max(maxX, track.px[i]);
      minZ = Math.min(minZ, track.pz[i]); maxZ = Math.max(maxZ, track.pz[i]);
      sumY += track.py[i]; count++;
    }
    this.centre = new THREE.Vector3((minX + maxX) / 2, sumY / count, (minZ + maxZ) / 2);
    this.radius = Math.max(maxX - minX, maxZ - minZ) / 2 + 60;
    this.t = 0;
    window.addEventListener('keydown', this.skip);
    window.addEventListener('pointerdown', this.skip);
  }

  stop() {
    this.t = SECONDS;
    window.removeEventListener('keydown', this.skip);
    window.removeEventListener('pointerdown', this.skip);
    this.world.setFogMix(1);
  }

  /** Call after CameraRig.update: the camera then holds the grid pose this intro ends on. */
  update(dt) {
    const cam = this.world.camera;
    this.end.position.copy(cam.position);
    this.end.turn.copy(cam.quaternion);
    this.end.fov = cam.fov;

    this.t = Math.min(SECONDS, this.t + dt);
    const k = this.t / SECONDS;
    const angle = ORBIT * ease(Math.min(1, k / OVERVIEW)) - ORBIT / 2;
    const dist = Math.min(FAR, this.radius * 1.9);
    this.aerial.set(this.centre.x + Math.sin(angle) * dist * 0.55, this.centre.y + dist * 0.85, this.centre.z + Math.cos(angle) * dist * 0.55);
    cam.position.copy(this.aerial);
    cam.up.set(0, 1, 0);
    cam.lookAt(this.centre);
    this.aerialTurn.copy(cam.quaternion);

    const swoop = ease(Math.max(0, (k - OVERVIEW) / (1 - OVERVIEW)));
    cam.position.lerpVectors(this.aerial, this.end.position, swoop);
    cam.quaternion.slerpQuaternions(this.aerialTurn, this.end.turn, swoop);
    cam.fov = 55 + (this.end.fov - 55) * swoop;
    cam.updateProjectionMatrix();
    this.world.setFogMix(swoop * swoop);
    if (!this.active) this.stop();
  }
}
