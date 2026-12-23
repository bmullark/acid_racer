import * as THREE from 'three';
import { V0 } from '../sim/constants.js';
import { ZONE_IDS } from '../sim/zones.js';
import { clamp } from '../util/math.js';

/**
 * The race camera: a chase cam that shakes on hits and widens with speed, and a
 * driver's-eye cockpit view it blends into while the player is inside a wormhole.
 * In the cockpit an air spin rolls the view with the craft (the chase cam stays level, so a flip reads from outside).
 */
export class CameraRig {
  constructor(world) {
    this.world = world;
    this.reset();
  }

  reset() {
    this.position = null; this.pov = 0; this.shake = 0;
    this.world.camera.up.set(0, 1, 0);
  }

  /** Add camera shake (0..1). */
  kick(amount) { this.shake = Math.max(this.shake, amount); }

  /** 0..1 how far we are into the cockpit view. */
  get cockpit() { return this.pov * this.pov * (3 - 2 * this.pov); }

  update(dt, player, track, racing) {
    const cam = this.world.camera;
    const S = track.sample(player.s);
    const yaw = S.yaw + player.slip * 0.45;                  // the camera swings a little with the nose
    const flat = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
    // in a loop the camera rides the road's own frame: along the tangent, "up" = the road normal (rolled sideways in a corkscrew)
    const nR = -S.rollS;
    const normal = new THREE.Vector3(flat.x * S.nF + Math.cos(yaw) * nR, S.nY, flat.z * S.nF - Math.sin(yaw) * nR);
    const forward = S.loop && !S.roll ? flat.clone().multiplyScalar(S.nY).setY(-S.nF) : flat;
    const p = track.worldPos(player.s, player.x * 0.7, player.y);
    const base = new THREE.Vector3(p.x, p.y, p.z);
    const speed01 = clamp(player.vs / (V0 * 1.6), 0, 1);

    const chase = base.clone().addScaledVector(forward, -(11 + 3 * player.boostEnv - 2 * speed01));
    chase.addScaledVector(normal, 4.4 + (player.grounded ? 0 : 1.5));

    // ease into the cockpit inside wormholes
    const inWormhole = ZONE_IDS[S.zone] === 'worm' && racing;
    this.pov += ((inWormhole ? 1 : 0) - this.pov) * (1 - Math.exp(-dt * (inWormhole ? 4 : 7)));
    const cockpit = base.clone().addScaledVector(forward, 0.5).addScaledVector(normal, 0.55);
    const blend = this.cockpit;
    const want = chase.lerp(cockpit, blend);

    if (!this.position) this.position = want.clone();
    this.position.lerp(want, 1 - Math.exp(-dt * (S.loop ? 16 : 9 + 14 * blend)));
    cam.position.copy(this.position);

    this.shake = Math.max(0, this.shake - dt * 2.2);
    if (player.warpLevel > 0.1) this.shake = Math.max(this.shake, 0.12 * player.warpLevel);        // rumble while warping
    if (this.shake > 0) {
      cam.position.add(new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(this.shake * 1.4));
    }
    const look = base.clone().addScaledVector(forward, 18);
    look.addScaledVector(normal, 1 + clamp(player.vy * 0.25, -3, 3) * 0.3);
    cam.up.lerp(normal, 1 - Math.exp(-dt * 10)).normalize();
    cam.lookAt(look);
    cam.rotateZ(-(S.roll ? 0 : player.roll) * 0.35 + -player.vx * 0.004 + player.spin * blend);        // spin is the craft's roll about the same forward axis (gfx/shipMesh.js)
    cam.fov = 66 + 16 * speed01 + 14 * player.boostEnv + 22 * blend + 26 * player.warpLevel;
    cam.updateProjectionMatrix();
  }
}
