import * as THREE from 'three';

const BOLT_COLOR = 0x7dfcff;
const BOLT_HEIGHT = 1.6;            // above the road

/** Draws the orb shots in flight: a bright glowing orb that slides down the track ahead of the shooter. */
export class BoltMeshes {
  constructor(scene) {
    this.scene = scene;
    this.meshes = new Map();
    this.geometry = new THREE.IcosahedronGeometry(0.9, 1);
    this.material = new THREE.MeshBasicMaterial({ color: BOLT_COLOR, fog: false });
  }

  /** Add meshes for new bolts, move the rest, drop the gone ones. */
  sync(bolts, track) {
    for (const [b, mesh] of this.meshes) if (!bolts.includes(b)) { this.scene.remove(mesh); this.meshes.delete(b); }
    for (const b of bolts) {
      let mesh = this.meshes.get(b);
      if (!mesh) { mesh = new THREE.Mesh(this.geometry, this.material); this.scene.add(mesh); this.meshes.set(b, mesh); }
      const S = track.sample(b.s);
      const p = track.worldPos(b.s, b.x, track.height(S, b.x) + BOLT_HEIGHT);
      mesh.position.set(p.x, p.y, p.z);
      mesh.scale.setScalar(1 + 0.25 * Math.sin(b.travelled * 0.6));
    }
  }

  clear() { this.sync([], null); }
}
