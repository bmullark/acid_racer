import * as THREE from 'three';

/** Draws the weapon system's dropped hazards (oil slicks) as dark discs lying on the track. */
export class HazardMeshes {
  constructor(scene) { this.scene = scene; this.meshes = new Map(); }

  /** Add meshes for new hazards, drop meshes for gone ones. */
  sync(hazards, track, color) {
    for (const [h, mesh] of this.meshes) {
      if (!hazards.includes(h)) { this.scene.remove(mesh); mesh.geometry.dispose(); mesh.material.dispose(); this.meshes.delete(h); }
    }
    for (const h of hazards) {
      if (!this.meshes.has(h)) this.meshes.set(h, this.build(h, track, color));
    }
  }

  build(h, track, color) {
    const S = track.sample(h.s);
    const mesh = new THREE.Mesh(
      new THREE.CircleGeometry(h.radius, 14).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(...color), transparent: true, opacity: 0.8, depthWrite: false }));
    const p = track.worldPos(h.s, h.x, track.height(S, h.x) + 0.15);
    mesh.position.set(p.x, p.y, p.z);
    mesh.rotation.set(Math.atan(S.slope), S.yaw, Math.atan(track.dhdx(S, h.x)), 'YXZ');
    this.scene.add(mesh);
    return mesh;
  }

  clear() { this.sync([], null, null); }
}
