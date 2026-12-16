import * as THREE from 'three';
import { STEP, ZONES, ZONE_IDS } from '../sim/pieces.js';
import { PIPE_FLAT } from '../sim/track.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

const C = {
  roadA: [0.09, 0.06, 0.2],
  roadB: [0.13, 0.09, 0.28],
  edge: [0.6, 1.0, 0.0],
  center: [0.0, 0.85, 1.0],
  pad: [1.0, 0.85, 0.0],
  pipe: [1.0, 0.17, 0.85],
  rail: [0.5, 1.0, 0.1],
};
const FOG = 0x2a0640;

/** One mesh + material per piece so we can pick and highlight them. */
function buildPieceGeometry(track, pi) {
  const [s0, s1] = track.pieceRange(pi);
  const a = Math.round(s0 / STEP);
  const b = Math.min(Math.round(s1 / STEP), track.n - 1);
  const J = 16;
  const pos = [], col = [], idx = [];
  const rows = b - a + 1;

  for (let i = a; i <= b; i++) {
    const hwL = track.halfWL[i], hwR = track.halfWR[i];
    const cx = track.px[i], cz = track.pz[i], yaw = track.yaw[i];
    const rx = Math.cos(yaw), rz = -Math.sin(yaw);
    const stripe = Math.floor((i * STEP) / 10) & 1;
    const zid = track.zone[Math.min(i, Math.max(a, b - 1))];
    const zc = ZONES[ZONE_IDS[zid]].color;
    const hasZone = zid > 0;
    for (let j = 0; j <= J; j++) {
      const x = -hwL + ((hwL + hwR) * j) / J;
      const ax = Math.abs(x);
      const pa = x < 0 ? track.pipeL[i] : track.pipeR[i];
      pos.push(cx + rx * x, track.heightAt(i, x), cz + rz * x);
      let c = stripe ? C.roadB : C.roadA;
      if (pa > 0 && ax > PIPE_FLAT) c = mix(c, C.pipe, clamp((ax - PIPE_FLAT) / 17, 0, 1) * 0.75 * pa);
      if (ax < (hwL + hwR) / J * 0.5 && Math.floor((i * STEP) / 4) & 1) c = mix(c, C.center, 0.85);
      if (track.pad[i] && ax <= 4.01) c = stripe ? C.pad : mix(C.pad, [0.4, 0.3, 0], 0.5);
      if (hasZone) c = mix(c, zc, 0.22);
      if (j === 0 || j === J) c = hasZone ? mix(C.edge, zc, 0.65) : C.edge;
      else if (j === 1 || j === J - 1) c = mix(c, C.edge, 0.22);
      col.push(c[0], c[1], c[2]);
    }
  }
  const W = J + 1;
  for (let r = 0; r < rows - 1; r++) {
    const i = a + r;
    if (!(track.solid[i] && track.solid[i + 1])) continue;
    for (let j = 0; j < J; j++) {
      const p = r * W + j, q = (r + 1) * W + j;
      idx.push(p, q, p + 1, p + 1, q, q + 1);
    }
  }

  // rails
  let vbase = pos.length / 3;
  for (const side of [-1, 1]) {
    for (let i = a; i <= b; i++) {
      const hw = side < 0 ? track.halfWL[i] : track.halfWR[i];
      const cx = track.px[i], cz = track.pz[i], yaw = track.yaw[i];
      const rx = Math.cos(yaw), rz = -Math.sin(yaw);
      const x = side * hw, y = track.heightAt(i, x);
      const zid = track.zone[Math.min(i, Math.max(a, b - 1))];
      const rc = zid > 0 ? mix(C.rail, ZONES[ZONE_IDS[zid]].color, 0.6) : C.rail;
      pos.push(cx + rx * x, y, cz + rz * x, cx + rx * (x - side * 0.3), y + 1.5, cz + rz * (x - side * 0.3));
      const k = (Math.floor((i * STEP) / 10) & 1) ? 1 : 0.7;
      col.push(rc[0] * 0.5, rc[1] * 0.5, rc[2] * 0.5, rc[0] * k, rc[1] * k, rc[2] * k);
    }
    for (let r = 0; r < rows - 1; r++) {
      const i = a + r;
      if (!(track.rails[i] && track.rails[i + 1] && track.solid[i] && track.solid[i + 1])) continue;
      const p = vbase + r * 2;
      idx.push(p, p + 2, p + 1, p + 1, p + 2, p + 3);
    }
    vbase += rows * 2;
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}

function makeCheckerTexture() {
  const c = document.createElement('canvas');
  c.width = 32; c.height = 8;
  const g = c.getContext('2d');
  for (let y = 0; y < 2; y++) for (let x = 0; x < 8; x++) {
    g.fillStyle = (x + y) & 1 ? '#fff' : '#111';
    g.fillRect(x * 4, y * 4, 4, 4);
  }
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter;
  return t;
}

export class Particles {
  constructor(scene, n = 400) {
    this.n = n; this.i = 0;
    this.pos = new Float32Array(n * 3).fill(1e5);
    this.col = new Float32Array(n * 3);
    this.vel = new Float32Array(n * 3);
    this.life = new Float32Array(n);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    this.points = new THREE.Points(g, new THREE.PointsMaterial({ size: 2, sizeAttenuation: false, vertexColors: true, fog: false }));
    this.points.frustumCulled = false;
    scene.add(this.points);
  }
  emit(x, y, z, vx, vy, vz, color, life) {
    const k = this.i; this.i = (this.i + 1) % this.n;
    this.pos[k * 3] = x; this.pos[k * 3 + 1] = y; this.pos[k * 3 + 2] = z;
    this.vel[k * 3] = vx; this.vel[k * 3 + 1] = vy; this.vel[k * 3 + 2] = vz;
    this.col[k * 3] = color[0]; this.col[k * 3 + 1] = color[1]; this.col[k * 3 + 2] = color[2];
    this.life[k] = life;
  }
  update(dt) {
    for (let k = 0; k < this.n; k++) {
      if (this.life[k] <= 0) continue;
      this.life[k] -= dt;
      if (this.life[k] <= 0) { this.pos[k * 3 + 1] = 1e5; continue; }
      this.vel[k * 3 + 1] -= 9 * dt;
      this.pos[k * 3] += this.vel[k * 3] * dt;
      this.pos[k * 3 + 1] += this.vel[k * 3 + 1] * dt;
      this.pos[k * 3 + 2] += this.vel[k * 3 + 2] * dt;
    }
    this.points.geometry.attributes.position.needsUpdate = true;
    this.points.geometry.attributes.color.needsUpdate = true;
  }
}

export class World {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.rez = 288;                     // internal render height - PS1-ish
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(FOG, 90, 600);
    this.scene.background = new THREE.Color(FOG);
    this.camera = new THREE.PerspectiveCamera(70, 16 / 9, 0.5, 5000);

    this.scene.add(new THREE.AmbientLight(0x8060c0, 1.6));
    const sun = new THREE.DirectionalLight(0xffe0ff, 2.2);
    sun.position.set(0.4, 1, 0.6);
    this.scene.add(sun);

    this.trackGroup = new THREE.Group();
    this.scene.add(this.trackGroup);
    this.pieceMeshes = [];
    this.obstacleMeshes = [];
    this.pickupMeshes = [];
    this.wormAlpha = 0.22;
    this.collected = null;                 // Set of pickup ids the player already has
    this.selected = -1;
    this.ships = [];
    this.particles = new Particles(this.scene);

    this.buildSky();

    this.cursor = new THREE.Mesh(
      new THREE.ConeGeometry(2.2, 6, 4),
      new THREE.MeshBasicMaterial({ color: 0xffe600, fog: false }));
    this.cursor.geometry.rotateX(-Math.PI / 2);
    this.cursor.visible = false;
    this.scene.add(this.cursor);

    this.beat = 0;
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  /** Builder view needs to see the whole track; the race wants atmospheric fog. */
  setFog(on) {
    this.scene.fog.near = on ? 90 : 1e6; this.scene.fog.far = on ? 600 : 2e6;
    // wormhole roofs are solid in the race, ghosted in the builder so you can see the track inside
    this.wormAlpha = on ? 1 : 0.22;
    if (this.wormMat) { this.wormMat.uniforms.uAlpha.value = this.wormAlpha; this.wormMat.depthWrite = on; }
  }

  setRez(h) { this.rez = h; this.resize(); }

  resize() {
    const cw = this.canvas.clientWidth || window.innerWidth;
    const ch = this.canvas.clientHeight || window.innerHeight;
    const h = this.rez;
    const w = Math.round((cw / ch) * h);
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  buildSky() {
    // gradient dome
    const g = new THREE.SphereGeometry(3000, 16, 10);
    const pos = g.attributes.position, col = [];
    for (let i = 0; i < pos.count; i++) {
      const t = clamp(pos.getY(i) / 3000, -0.3, 1);
      const c = t < 0 ? [0.1, 0.0, 0.22]
        : mix([0.55, 0.06, 0.45], [0.03, 0.0, 0.14], Math.pow(t, 0.55));
      col.push(c[0], c[1], c[2]);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    this.sky = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
    this.sky.renderOrder = -10;
    this.scene.add(this.sky);

    // sun
    const sg = new THREE.CircleGeometry(260, 24);
    const sp = sg.attributes.position, sc = [];
    for (let i = 0; i < sp.count; i++) {
      const t = clamp((sp.getY(i) + 260) / 520, 0, 1);
      const c = mix([1.0, 0.1, 0.6], [1.0, 0.95, 0.2], 1 - t);
      sc.push(c[0], c[1], c[2]);
    }
    sg.setAttribute('color', new THREE.Float32BufferAttribute(sc, 3));
    this.sun = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, depthWrite: false }));
    this.sun.renderOrder = -9;
    this.sunDir = new THREE.Vector3(0.25, 0.18, -1).normalize();
    this.scene.add(this.sun);

    // stars
    const n = 500, sp2 = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const th = Math.random() * Math.PI * 2, ph = Math.acos(Math.random() * 0.9 + 0.1);
      sp2[i * 3] = 2800 * Math.sin(ph) * Math.cos(th);
      sp2[i * 3 + 1] = 2800 * Math.cos(ph);
      sp2[i * 3 + 2] = 2800 * Math.sin(ph) * Math.sin(th);
    }
    const stg = new THREE.BufferGeometry();
    stg.setAttribute('position', new THREE.BufferAttribute(sp2, 3));
    this.stars = new THREE.Points(stg, new THREE.PointsMaterial({ color: 0xffffff, size: 2, sizeAttenuation: false, fog: false }));
    this.stars.renderOrder = -8;
    this.scene.add(this.stars);
  }

  clearTrack() {
    for (const m of this.trackGroup.children.slice()) {
      this.trackGroup.remove(m);
      m.geometry?.dispose();
      if (m.material && m.material !== this._sharedMat) m.material.dispose?.();
    }
    this.pieceMeshes = [];
    this.obstacleMeshes = [];
    this.pickupMeshes = [];
  }

  setTrack(track) {
    this.track = track;
    this.clearTrack();
    const np = track.pieces.length + 1;           // + runoff
    for (let pi = 0; pi < np; pi++) {
      const mat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
      const mesh = new THREE.Mesh(buildPieceGeometry(track, pi), mat);
      mesh.userData.piece = pi;
      mesh.frustumCulled = false;
      this.trackGroup.add(mesh);
      this.pieceMeshes.push(mesh);
    }
    this.buildDeco(track);
    this.buildObstacles(track);
    this.buildPickups(track);
    this.buildWormholes(track);
    this.buildGates(track);
    this.buildGround(track);
  }

  buildDeco(track) {
    const pos = [], col = [];
    const seg = (a, b, c) => { pos.push(...a, ...b); col.push(...c, ...c); };
    const ground = track.minY - 45;
    const n = track.n;
    for (let i = 0; i < n - 1; i += 5) {
      const hw = Math.min(track.halfWL[i], track.halfWR[i]);
      const cx = track.px[i], cy = track.py[i], cz = track.pz[i], yaw = track.yaw[i];
      const rx = Math.cos(yaw), rz = -Math.sin(yaw);
      const P = (x, h) => [cx + rx * x, h, cz + rz * x];
      const base = (x) => track.heightAt(i, x);
      if (track.solid[i]) {
        seg(P(0, cy - 0.4), P(0, ground), [0.28, 0.1, 0.5]);
        if (i % 20 === 0) { seg(P(-hw * 0.9, base(-hw * 0.9)), P(0, cy - 0.4), [0.2, 0.08, 0.4]); seg(P(hw * 0.9, base(hw * 0.9)), P(0, cy - 0.4), [0.2, 0.08, 0.4]); }
      }
      const zid = track.zone[i];
      if (zid > 0 && track.solid[i]) {
        const zc = ZONES[ZONE_IDS[zid]].color;
        const zcol = [Math.min(1, zc[0] + 0.1), Math.min(1, zc[1] + 0.1), Math.min(1, zc[2] + 0.1)];
        const ZID = ZONE_IDS[zid];
        if (ZID === 'tunnel') {
          const N = 12;
          let prev = null;
          for (let k = 0; k <= N; k++) {
            const th = Math.PI * (k / N);
            const x = Math.cos(th) * hw;
            const p = P(x, base(x) + Math.sin(th) * 9);
            if (prev) seg(prev, p, zcol);
            prev = p;
          }
        } else if (ZID === 'hype') {
          const top = Math.max(base(-hw), base(hw)) + 8;
          seg(P(-hw, base(-hw)), P(-hw, top), zcol);
          seg(P(hw, base(hw)), P(hw, top), zcol);
          seg(P(-hw, top), P(hw, top), zcol);
        } else if (ZID === 'echo' && i % 10 === 0) {
          const top = (base(-hw) + base(hw)) / 2 + 7;
          seg(P(-hw, base(-hw)), P(0, top), zcol);
          seg(P(0, top), P(hw, base(hw)), zcol);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const lines = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true }));
    lines.frustumCulled = false;
    this._sharedMat = lines.material;
    this.trackGroup.add(lines);
    this.deco = lines;
  }

  buildObstacles(track) {
    const geo = new THREE.BoxGeometry(4, 3.5, 4);
    const edges = new THREE.EdgesGeometry(geo);
    for (const o of track.obstacles) {
      const S = track.sample(o.s);
      const g = new THREE.Group();
      g.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x8a1030 })));
      g.add(new THREE.LineSegments(edges, new THREE.LineBasicMaterial({ color: 0xffe600 })));
      const p = track.worldPos(o.s, o.x, track.height(S, o.x) + 1.75);
      g.position.set(p.x, p.y, p.z);
      g.rotation.y = S.yaw;
      this.trackGroup.add(g);
      this.obstacleMeshes.push(g);
    }
  }

  /** Closed roof over every run of 'worm' zone track, with an animated warp-light shader. */
  buildWormholes(track) {
    const wid = ZONE_IDS.indexOf('worm');
    this.wormMat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uBeat: { value: 0 }, uAlpha: { value: this.wormAlpha } },
      transparent: true, side: THREE.DoubleSide, depthWrite: this.wormAlpha >= 1,
      vertexShader: `
        attribute vec2 aUv; varying vec2 vUv;
        void main() { vUv = aUv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        uniform float uTime, uBeat, uAlpha; varying vec2 vUv;
        void main() {
          float s = vUv.x, a = vUv.y;
          float ring = smoothstep(0.80, 1.0, fract(s * 0.07 + uTime * 1.3));          // rings rush at you
          float spoke = smoothstep(0.93, 1.0, fract(a * 16.0));
          float dash = step(0.55, fract(s * 0.045 + uTime * 3.2 + a * 9.0));          // warp streaks
          float streak = smoothstep(0.90, 1.0, fract(a * 23.0 + 0.5)) * dash;
          float hue = fract(s * 0.003 + uTime * 0.12 + a * 0.35);
          vec3 rgb = 0.5 + 0.5 * cos(6.2831 * (hue + vec3(0.0, 0.33, 0.67)));
          vec3 col = vec3(0.04, 0.0, 0.12) + rgb * (ring * 0.95 + spoke * 0.3 + streak * 0.85 + 0.07);
          col += rgb * uBeat * 0.3;
          gl_FragColor = vec4(col, uAlpha);
        }`,
    });
    let i = 0;
    while (i < track.n) {
      if (track.zone[i] !== wid || !track.solid[i]) { i++; continue; }
      let j = i;
      while (j + 1 < track.n && track.zone[j + 1] === wid && track.solid[j + 1]) j++;
      this.addTube(track, i, j + 1);
      i = j + 1;
    }
  }

  addTube(track, a, b) {
    const K = 28, pos = [], uv = [], idx = [];
    for (let i = a; i <= b; i++) {
      const hwL = track.halfWL[i], hwR = track.halfWR[i];
      const cx = track.px[i], cz = track.pz[i], yaw = track.yaw[i];
      const rx = Math.cos(yaw), rz = -Math.sin(yaw);
      const yL = track.heightAt(i, -hwL), yR = track.heightAt(i, hwR);
      const half = (hwL + hwR) / 2, xc = (hwR - hwL) / 2;
      const roof = 8.5 + Math.max(0, Math.max(yL, yR) - track.py[i]) * 0.6;
      for (let k = 0; k <= K; k++) {
        const th = (Math.PI * k) / K, c = Math.cos(th);
        const x = xc + half * c;
        const y = yR + (yL - yR) * (1 - c) / 2 + Math.sin(th) * roof + 0.8;
        pos.push(cx + rx * x, y, cz + rz * x);
        uv.push(i * STEP, k / K);
      }
    }
    const W = K + 1;
    for (let r = 0; r < b - a; r++) for (let k = 0; k < K; k++) {
      const p = r * W + k, q = (r + 1) * W + k;
      idx.push(p, q, p + 1, p + 1, q, q + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('aUv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    const m = new THREE.Mesh(g, this.wormMat);
    m.frustumCulled = false;
    m.renderOrder = 2;
    this.trackGroup.add(m);
  }

  buildPickups(track) {
    // glowing orbs, chevron wall pads, and the pint
    const orbGeo = new THREE.OctahedronGeometry(0.9, 0);
    const orbMat = new THREE.MeshBasicMaterial({ color: 0x00f0ff });
    const padGeo = new THREE.BoxGeometry(5, 0.25, 7);
    const padMat = new THREE.MeshBasicMaterial({ color: 0xffe600 });
    const padEdge = new THREE.EdgesGeometry(padGeo);
    const glass = new THREE.CylinderGeometry(0.95, 0.65, 2.3, 8);
    const head = new THREE.CylinderGeometry(0.97, 0.95, 0.55, 8);
    const ring = new THREE.TorusGeometry(1.7, 0.1, 4, 14);
    const glassMat = new THREE.MeshBasicMaterial({ color: 0x1a0c08 });
    const rubyMat = new THREE.MeshBasicMaterial({ color: 0x5a1a10 });
    const headMat = new THREE.MeshBasicMaterial({ color: 0xf6ecd2 });
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xffd23a });
    for (const q of track.pickups) {
      const S = track.sample(q.s);
      const g = new THREE.Group();
      const p = track.worldPos(q.s, q.x, 0);
      if (q.kind === 'orb') {
        g.add(new THREE.Mesh(orbGeo, orbMat));
        p.y = track.height(S, q.x) + q.h;
      } else if (q.kind === 'wallpad') {
        const m = new THREE.Mesh(padGeo, padMat);
        g.add(m, new THREE.LineSegments(padEdge, new THREE.LineBasicMaterial({ color: 0xffffff })));
        // lie flat on the wall surface
        const sl = track.dhdx(S, q.x);
        g.rotation.order = 'YXZ';
        g.userData.tilt = Math.atan(sl);
        p.y = track.height(S, q.x) + 0.25;
      } else {
        const body = new THREE.Mesh(glass, glassMat);
        const ruby = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.55, 1.7, 8), rubyMat);
        ruby.position.y = -0.1;
        const hd = new THREE.Mesh(head, headMat); hd.position.y = 1.4;
        const r1 = new THREE.Mesh(ring, ringMat); r1.rotation.x = Math.PI / 2; r1.scale.set(1, 1, 1);
        g.add(body, ruby, hd, r1);
        g.scale.setScalar(1.25);
        p.y = track.height(S, q.x) + q.h;
      }
      g.position.set(p.x, p.y, p.z);
      g.rotation.y = S.yaw;
      if (g.userData.tilt !== undefined) g.rotation.z = g.userData.tilt;
      this.trackGroup.add(g);
      this.pickupMeshes.push({ g, q, baseY: p.y });
    }
  }

  buildGates(track) {
    const tex = makeCheckerTexture();
    const mk = (s, finish) => {
      const S = track.sample(s);
      const g = new THREE.Group();
      const col = finish ? 0xffffff : 0x7cff00;
      const post = new THREE.BoxGeometry(1.2, 12, 1.2);
      const l = new THREE.Mesh(post, new THREE.MeshBasicMaterial({ color: col }));
      const r = l.clone();
      l.position.set(-(S.halfW + 1), 6, 0); r.position.set(S.halfW + 1, 6, 0);
      const top = new THREE.Mesh(new THREE.BoxGeometry(S.halfW * 2 + 3, 2.4, 1.2),
        finish ? new THREE.MeshBasicMaterial({ map: tex }) : new THREE.MeshBasicMaterial({ color: col }));
      top.position.set(0, 12, 0);
      g.add(l, r, top);
      g.position.set(S.x, S.y, S.z);
      g.rotation.y = S.yaw;
      this.trackGroup.add(g);
    };
    mk(3, false);
    mk(track.length, true);
  }

  buildGround(track) {
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (let i = 0; i < track.n; i++) {
      minX = Math.min(minX, track.px[i]); maxX = Math.max(maxX, track.px[i]);
      minZ = Math.min(minZ, track.pz[i]); maxZ = Math.max(maxZ, track.pz[i]);
    }
    const cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2;
    const half = Math.max(1600, Math.max(maxX - minX, maxZ - minZ) / 2 + 1200);
    const stepG = 80;
    const pos = [];
    const y = track.minY - 45;
    const x0 = Math.floor((cx - half) / stepG) * stepG, z0 = Math.floor((cz - half) / stepG) * stepG;
    for (let k = 0; k * stepG <= half * 2; k++) {
      const x = x0 + k * stepG, z = z0 + k * stepG;
      pos.push(x, y, cz - half, x, y, cz + half);
      pos.push(cx - half, y, z, cx + half, y, z);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const grid = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x8a1c9a }));
    grid.frustumCulled = false;
    this.trackGroup.add(grid);
  }

  setSelected(pi) { this.selected = pi; }

  /** Show the "insert here" marker at the end of piece pi (or at the start for -1). */
  setCursor(track, pi) {
    if (!track) { this.cursor.visible = false; return; }
    const s = pi < 0 ? 0 : track.pieceRange(pi)[1];
    const S = track.sample(Math.min(s, track.length + 0.5));
    this.cursor.visible = true;
    this.cursor.position.set(S.x, S.y + 3, S.z);
    this.cursor.rotation.set(0, S.yaw, 0);
  }

  // ---------------------------------------------------------------- ships
  makeShip(color, accent = 0xffffff) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.ConeGeometry(1.1, 4.2, 4).rotateX(-Math.PI / 2).rotateZ(Math.PI / 4),
      new THREE.MeshLambertMaterial({ color, flatShading: true }));
    body.scale.set(1.15, 0.45, 1);
    g.add(body);
    const wingMat = new THREE.MeshLambertMaterial({ color: accent, flatShading: true });
    for (const s of [-1, 1]) {
      const w = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.12, 1.5), wingMat);
      w.position.set(s * 1.35, -0.1, 0.8); w.rotation.set(0, s * -0.45, s * 0.1);
      g.add(w);
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.7, 0.9), wingMat);
      fin.position.set(s * 0.95, 0.35, 1.4);
      g.add(fin);
    }
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.8, 4).rotateX(Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0x66ffff, fog: false }));
    flame.position.set(0, 0, 2.7);
    g.add(flame);
    g.userData.flame = flame;

    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 4.2).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.5, depthWrite: false }));
    this.scene.add(g, shadow);
    const rec = { group: g, shadow, flame };
    this.ships.push(rec);
    return rec;
  }

  clearShips() {
    for (const s of this.ships) { this.scene.remove(s.group); this.scene.remove(s.shadow); }
    this.ships = [];
  }

  placeShip(rec, ship, track) {
    const p = track.worldPos(ship.s, ship.x, ship.y);
    rec.group.position.set(p.x, p.y, p.z);
    rec.group.rotation.set(ship.pitch, ship.heading, ship.roll + ship.spin, 'YXZ');
    const S = track.sample(ship.s);
    const sp = track.worldPos(ship.s, ship.x, S.solid ? track.height(S, ship.x) + 0.1 : -1e4);
    rec.shadow.position.set(sp.x, sp.y, sp.z);
    rec.shadow.rotation.set(Math.atan(S.slope), S.yaw, Math.atan(track.dhdx(S, ship.x)), 'YXZ');
    const h = clamp(1 - (ship.y - (sp.y + 1.2)) / 14, 0.15, 1);
    rec.shadow.scale.setScalar(h);
    const f = 0.6 + ship.boostEnv * 1.8 + (ship.finished ? -0.4 : 0);
    rec.flame.scale.set(1, 1, f);
    rec.flame.position.z = 2.2 + f * 0.9;
    rec.flame.material.color.setHex(ship.boostEnv > 0.05 ? 0xffe600 : 0x66ffff);
  }

  // ---------------------------------------------------------------- frame
  update(dt, beatPhase, camPos) {
    this.beat = beatPhase;
    const pulse = Math.exp(-beatPhase * 5);
    for (let i = 0; i < this.pieceMeshes.length; i++) {
      const m = this.pieceMeshes[i];
      const sel = i === this.selected;
      const v = 0.85 + pulse * 0.35 + (sel ? 0.45 + 0.25 * Math.sin(performance.now() / 120) : 0);
      m.material.color.setRGB(v, v, v);
    }
    this.obstacleMeshes.forEach((g, i) => {
      const o = this.track.obstacles[i];
      if (o.hitT > 0) { o.hitT -= dt; g.visible = false; } else g.visible = true;
    });
    const tNow = performance.now() / 1000;
    if (this.wormMat) { this.wormMat.uniforms.uTime.value = tNow; this.wormMat.uniforms.uBeat.value = pulse; }
    for (const m of this.pickupMeshes) {
      const got = this.collected && this.collected.has(m.q.id);
      m.g.visible = !got;
      if (got) continue;
      if (m.q.kind === 'orb') { m.g.rotation.y += dt * 3; m.g.position.y = m.baseY + Math.sin(tNow * 3 + m.q.id) * 0.3; }
      else if (m.q.kind === 'pint') { m.g.rotation.y += dt * 2.2; m.g.position.y = m.baseY + Math.sin(tNow * 2.5 + m.q.id) * 0.35; }
      else m.g.children[0].material.color.setHex(Math.floor(tNow * 6) & 1 ? 0xffe600 : 0xff8a00);
    }
    this.particles.update(dt);
    const p = camPos || this.camera.position;
    this.sky.position.copy(p);
    this.stars.position.copy(p);
    this.sun.position.copy(p).addScaledVector(this.sunDir, 2500);
    this.sun.lookAt(p);
  }

  render() { this.renderer.render(this.scene, this.camera); }

  /** Pick a piece index under normalised device coords. */
  pick(ndcX, ndcY) {
    const ray = this._ray || (this._ray = new THREE.Raycaster());
    ray.setFromCamera({ x: ndcX, y: ndcY }, this.camera);
    const hits = ray.intersectObjects(this.pieceMeshes, false);
    return hits.length ? hits[0].object.userData.piece : -1;
  }
}
