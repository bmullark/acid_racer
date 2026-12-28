import * as THREE from 'three';
import { HEX, applyTheme } from './palette.js';
import { resolveTheme, DEFAULT_THEME } from './themes.js';
import { Particles } from './particles.js';
import { Smoke } from './smoke.js';
import { Spray } from './spray.js';
import { WarpTunnel } from './warpTunnel.js';
import { Sky } from './sky.js';
import { buildPieceGeometry } from './trackMesh.js';
import { buildDecoration } from './decoration.js';
import { buildObstacleMeshes, buildObstacleMesh, updateObstacleMeshes, pruneObstacles } from './obstacleMeshes.js';
import { buildPickupMeshes, buildPickupMesh, animatePickupMeshes } from './pickupMeshes.js';
import { buildGapEdges } from './gapMesh.js';
import { RhythmScenery } from './rhythmScenery.js';
import { buildGates } from './gates.js';
import { buildGround } from './ground.js';
import { createWormholeMaterial, setWormholeOpacity, animateWormhole, buildWormholes } from './wormhole.js';
import { createShipMesh, placeShipMesh } from './shipMesh.js';

const RENDER_HEIGHT = 288;          // internal render height: PS1-ish, upscaled with pixelated CSS
const GHOSTED_WORMHOLE = 0.22;      // builder view: see through the tube roof

/**
 * The three.js scene: renderer, camera, sky, the built track and the ships.
 * The builder (ui/editor.js) and the race (race/race.js) both drive one World;
 * neither touches three.js objects directly except the camera.
 */
export class World {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.rez = RENDER_HEIGHT;
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(HEX.fog, 90, 600);
    this.scene.background = new THREE.Color(HEX.fog);
    this.camera = new THREE.PerspectiveCamera(70, 16 / 9, 0.5, 15000);

    this.scene.add(new THREE.AmbientLight(0x8060c0, 1.6));
    const sun = new THREE.DirectionalLight(0xffe0ff, 2.2);
    sun.position.set(0.4, 1, 0.6);
    this.scene.add(sun);

    this.theme = resolveTheme(DEFAULT_THEME);
    this.themeKey = JSON.stringify(DEFAULT_THEME);
    this.sky = new Sky(this.scene, this.theme);
    this.particles = new Particles(this.scene);
    this.smoke = new Smoke(this.scene);
    this.spray = new Spray(this.scene);
    this.warpTunnel = new WarpTunnel(this.camera, this.scene);
    this.scenery = new RhythmScenery(this.scene);
    this.songBeat = 0;                  // set by the race each frame; scenery and pickups glow to it
    this.warpLevel = 0;                 // 0..1, set by the race while a portal warp is on
    this.trackGroup = new THREE.Group();
    this.scene.add(this.trackGroup);

    this.cursor = this.buildCursor();
    this.pieceMeshes = [];
    this.pickupMeshes = [];
    this.ships = [];
    this.selected = -1;
    this.collected = null;              // Set of pickup ids the player already has (hidden in the scene)
    this.wormholeMaterial = createWormholeMaterial(GHOSTED_WORMHOLE);

    this.resize();
    new ResizeObserver(() => { this.resize(); this.render(); }).observe(canvas);       // the compact builder's drawers resize it, not only the window
  }

  buildCursor() {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(2.2, 6, 4), new THREE.MeshBasicMaterial({ color: HEX.cursor, fog: false }));
    cone.geometry.rotateX(-Math.PI / 2);
    cone.visible = false;
    this.scene.add(cone);
    return cone;
  }

  // ------------------------------------------------------------------ view settings
  /**
   * Switch the world's look ({ preset, custom } from the project). Cheap when nothing
   * changed. Track meshes bake colours at build time, so callers follow it with setTrack().
   */
  setTheme(spec) {
    const key = JSON.stringify(spec);
    if (key === this.themeKey) return;
    this.themeKey = key;
    this.theme = resolveTheme(spec);
    applyTheme(this.theme);
    this.scene.fog.color.setHex(HEX.fog);
    this.scene.background.setHex(HEX.fog);
    this.sky.setTheme(this.theme);
  }

  /** The race wants atmospheric fog and solid tube roofs; the builder wants to see everything. */
  setFog(on) {
    this.scene.fog.near = on ? 90 : 1e6;
    this.scene.fog.far = on ? 600 : 2e6;
    setWormholeOpacity(this.wormholeMaterial, on ? 1 : GHOSTED_WORMHOLE);
  }

  /** The race's fog drawn in: 0 = none (the intro's view of the whole circuit), 1 = the usual race fog. */
  setFogMix(k) {
    this.scene.fog.near = 90 + (1 - k) * 1e5;
    this.scene.fog.far = 600 + (1 - k) * 2e5;
  }

  /** Internal render height in pixels (the canvas is stretched to the window). */
  setRez(height) { this.rez = height; this.resize(); }

  resize() {
    const cw = this.canvas.clientWidth || window.innerWidth;
    const ch = this.canvas.clientHeight || window.innerHeight;
    const w = Math.round((cw / ch) * this.rez);
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(w, this.rez, false);
    this.camera.aspect = w / this.rez;
    this.camera.updateProjectionMatrix();
  }

  // ------------------------------------------------------------------ track
  clearTrack() {
    for (const m of this.trackGroup.children.slice()) {
      this.trackGroup.remove(m);
      m.geometry?.dispose();
      if (m.material && m.material !== this.wormholeMaterial) m.material.dispose?.();
    }
    this.pieceMeshes = [];
    this.pickupMeshes = [];
    this.scenery.clear();
  }

  /** Rebuild every mesh for a Track. */
  setTrack(track) {
    this.track = track;
    this.clearTrack();
    for (let pi = 0; pi <= track.pieces.length; pi++) {           // + the runoff
      const mesh = new THREE.Mesh(buildPieceGeometry(track, pi), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
      mesh.userData.piece = pi;
      mesh.frustumCulled = false;
      this.trackGroup.add(mesh);
      this.pieceMeshes.push(mesh);
    }
    const decoration = buildDecoration(track);
    this.trackGroup.add(decoration, buildGround(track));
    buildObstacleMeshes(track, this.trackGroup);
    this.pickupMeshes = buildPickupMeshes(track, this.trackGroup);
    buildWormholes(track, this.wormholeMaterial, this.trackGroup);
    buildGates(track, this.trackGroup);
  }

  /** Add an obstacle that appeared mid-race (a rhythm hurdle), already inserted into the track. */
  addObstacleMesh(obstacle) { buildObstacleMesh(this.track, obstacle, this.trackGroup); }

  /** Cut a hole that opened mid-race (behind a fence), already in `track.gaps`, out of the road. */
  cutGap(gap) {
    const { from, to } = gap;
    this.trackGroup.add(buildGapEdges(this.track, gap));
    for (let pi = this.track.pieceIndexAt(from); pi <= this.track.pieceIndexAt(to - 1); pi++) {
      this.pieceMeshes[pi].geometry.dispose();
      this.pieceMeshes[pi].geometry = buildPieceGeometry(this.track, pi);
    }
  }

  /** Add a pickup that appeared mid-race (the rhythm layer's orbs). */
  addPickupMesh(pickup) { this.pickupMeshes.push(buildPickupMesh(this.track, pickup, this.trackGroup)); }

  /** Drop the meshes of spawned pickups the player has left behind. */
  prunePickups(playerS) {
    pruneObstacles(this.track, this.trackGroup, playerS);
    this.pickupMeshes = this.pickupMeshes.filter((m) => {
      if (!m.pickup.dynamic || m.pickup.s > playerS - 14) return true;
      this.trackGroup.remove(m.group);
      return false;
    });
  }

  setSelected(pieceIndex) { this.selected = pieceIndex; }

  /** Show the "insert here" marker at the end of piece pi (or at the start for -1). */
  setCursor(track, pi) {
    if (!track) { this.cursor.visible = false; return; }
    const s = pi < 0 ? 0 : track.pieceRange(pi)[1];
    const S = track.sample(Math.min(s, track.length + 0.5));
    this.cursor.visible = true;
    this.cursor.position.set(S.x, S.y + 3, S.z);
    this.cursor.rotation.set(0, S.yaw, 0);
  }

  /** Piece index under normalised device coordinates, or -1. */
  pick(ndcX, ndcY) {
    const ray = this._ray || (this._ray = new THREE.Raycaster());
    ray.setFromCamera({ x: ndcX, y: ndcY }, this.camera);
    const hits = ray.intersectObjects(this.pieceMeshes, false);
    return hits.length ? hits[0].object.userData.piece : -1;
  }

  // ------------------------------------------------------------------ ships
  makeShip(color, accent = 0xffffff, look = {}) {
    const mesh = createShipMesh(color, accent, look);
    this.scene.add(mesh.group, mesh.shadow);
    this.ships.push(mesh);
    return mesh;
  }

  clearShips() {
    for (const s of this.ships) { this.scene.remove(s.group); this.scene.remove(s.shadow); }
    this.ships = [];
  }

  placeShip(mesh, ship, track) { placeShipMesh(mesh, ship, track); }

  // ------------------------------------------------------------------ frame
  /** `beatPhase` (0..1 inside the beat) pulses the track; `cameraPosition` anchors the sky. */
  update(dt, beatPhase, cameraPosition) {
    const seconds = performance.now() / 1000;
    const pulse = Math.exp(-beatPhase * 5);
    this.pulsePieces(pulse, seconds);
    updateObstacleMeshes(this.track, dt);
    animatePickupMeshes(this.pickupMeshes, this.collected, dt, seconds, this.songBeat);
    animateWormhole(this.wormholeMaterial, seconds, pulse);
    this.particles.update(dt);
    this.smoke.update(dt);
    this.spray.update(dt);
    this.warpTunnel.update(this.warpLevel, seconds, pulse);
    this.sky.follow(cameraPosition || this.camera.position);
  }

  /** Brighten the track on each beat; flash the selected piece in the builder. */
  pulsePieces(pulse, seconds) {
    this.pieceMeshes.forEach((mesh, i) => {
      const selected = i === this.selected ? 0.45 + 0.25 * Math.sin(seconds * 8.3) : 0;
      const v = 0.85 + pulse * 0.35 + selected;
      mesh.material.color.setRGB(v, v, v);
    });
  }

  render() { this.renderer.render(this.scene, this.camera); }
}
