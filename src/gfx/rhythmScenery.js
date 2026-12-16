import * as THREE from 'three';
import { HEX } from './palette.js';

/**
 * Scenery that plays the song: light posts that flash on the hats, tall bars that
 * rise on the bass, and bands across the road on every kick. They are spawned a
 * few beats ahead (sim/rhythm.js) and glow exactly when their note sounds, so the
 * road looks like it is being played by the music.
 */
const POOL = { post: 40, pillar: 40, band: 24 };
const GONE_BEHIND = 14;            // units behind the camera before a piece of scenery is recycled
const SIDE_GAP = { post: 1.6, pillar: 4 };
const DIM = 0.42;                  // brightness before the note sounds

const COLOR = { post: new THREE.Color(HEX.rhythmHat), pillar: new THREE.Color(HEX.rhythmBass), band: new THREE.Color(HEX.rhythmKick) };

function makeMesh(kind) {
  const geometry = kind === 'band' ? new THREE.PlaneGeometry(1, 1.4).rotateX(-Math.PI / 2)
    : kind === 'pillar' ? new THREE.BoxGeometry(1.1, 1, 1.1).translate(0, 0.5, 0)
      : new THREE.BoxGeometry(0.45, 1, 0.45).translate(0, 0.5, 0);
  const material = new THREE.MeshBasicMaterial({ color: COLOR[kind], transparent: kind === 'band', depthWrite: kind !== 'band', fog: true });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.visible = false;
  mesh.frustumCulled = false;
  return mesh;
}

export class RhythmScenery {
  constructor(scene) {
    this.pools = {};
    this.live = [];
    for (const [kind, n] of Object.entries(POOL)) {
      this.pools[kind] = Array.from({ length: n }, () => { const m = makeMesh(kind); scene.add(m); return m; });
    }
  }

  /** Place one spawned event on the road (e = { kind, beat, s, side?, pitch? }). */
  spawn(e, track) {
    const mesh = this.pools[e.kind]?.find((m) => !m.visible);
    if (!mesh) return;
    const S = track.sample(e.s);
    const halfW = e.side < 0 ? S.halfWL : S.halfWR;
    const x = e.kind === 'band' ? 0 : (e.side || 1) * (halfW + SIDE_GAP[e.kind]);
    const p = track.worldPos(e.s, x, track.height(S, x) + (e.kind === 'band' ? 0.18 : 0));
    mesh.position.set(p.x, p.y, p.z);
    mesh.rotation.set(0, S.yaw, 0);
    if (e.kind === 'band') mesh.scale.set(S.halfWL + S.halfWR, 1, 1).setX(S.halfWL + S.halfWR);
    else if (e.kind === 'post') mesh.scale.set(1, 2.2, 1);
    else mesh.scale.set(1, 3 + Math.max(0, 52 - (e.pitch ?? 40)) * 0.7, 1);          // lower notes stand taller
    mesh.userData = { kind: e.kind, beat: e.beat, s: e.s, height: mesh.scale.y };
    mesh.material.color.copy(COLOR[e.kind]).multiplyScalar(DIM);
    mesh.visible = true;
    this.live.push(mesh);
  }

  /** Flash each piece as the song reaches its beat, recycle the ones behind the player. */
  update(songBeat, playerS) {
    for (let i = this.live.length - 1; i >= 0; i--) {
      const mesh = this.live[i], d = mesh.userData;
      if (d.s < playerS - GONE_BEHIND) { mesh.visible = false; this.live.splice(i, 1); continue; }
      const after = songBeat - d.beat;
      const glow = after < 0 ? DIM : DIM + (1 - DIM) * Math.exp(-after * (d.kind === 'band' ? 5 : 7));
      mesh.material.color.copy(COLOR[d.kind]).multiplyScalar(glow);
      if (d.kind === 'band') mesh.material.opacity = 0.15 + 0.7 * (glow - DIM);
      else if (d.kind === 'post') mesh.scale.y = d.height * (0.6 + 0.8 * glow);
      else mesh.scale.y = d.height * (0.35 + 0.65 * glow);
    }
  }

  clear() { for (const m of this.live) m.visible = false; this.live = []; }
}
