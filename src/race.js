import * as THREE from 'three';
import { Ship, AIDriver, collideShips } from './sim/ship.js';
import { V0, PIECES, ZONE_IDS } from './sim/pieces.js';
import { fmtTimeMs, clamp, $ } from './util.js';

const SIM_STEP = 1 / 60;
const RIVALS = [
  { name: 'NEON',   color: 0xff2bd6, accent: 0xffffff, skill: 1.0 },
  { name: 'VOLT',   color: 0x00d8ff, accent: 0xffe600, skill: 0.985 },
  { name: 'CHROME', color: 0xffa000, accent: 0x222244, skill: 0.97 },
];

function rng(seed) { let s = seed >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }

export class Race {
  constructor({ world, audio, project, onExit }) {
    this.world = world; this.audio = audio; this.project = project; this.onExit = onExit;
    this.keys = {};
    this.onKey = (e) => {
      const down = e.type === 'keydown';
      this.keys[e.code] = down;
      if (down && e.code === 'Escape') this.onExit();
      if (down && e.code === 'KeyR') this.start();
      if (down && !e.repeat && e.code === 'Space') {
        this.hopQueued = true;
        this.spaceFresh = !!(this.player && !this.player.grounded);   // a press made mid-air starts a spin
      }
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
    };
  }

  attach() { window.addEventListener('keydown', this.onKey); window.addEventListener('keyup', this.onKey); }
  detach() { window.removeEventListener('keydown', this.onKey); window.removeEventListener('keyup', this.onKey); }

  get ts() { return this.audio.bpm / 120; }

  start() {
    const audio = this.audio, world = this.world;
    audio.ensure();
    audio.stop();
    this.track = this.project.track();
    world.setTrack(this.track);
    world.setSelected(-1);
    world.setCursor(null);
    world.clearShips();

    const rand = rng(42);
    this.ships = [];
    this.player = new Ship('YOU', { isPlayer: true, color: 0xb6ff00 });
    this.player.reset(8, 0);
    world.collected = this.player.got;
    this.hopQueued = false; this.spaceFresh = false;
    const cues = (audio.song && audio.song.cues) || [];
    this.modCues = cues.filter((c) => c.kind === 'moderation').map((c) => c.beat).sort((a, b) => a - b);
    this.lastBeat = -1;
    this.pintCount = 0;
    this.pintTotal = this.track.pickups.filter((q) => q.kind === 'pint').length;
    this.player.rec = world.makeShip(0xb6ff00, 0xff2bd6);
    this.ships.push(this.player);
    const slots = [[5, -4.5], [5, 4.5], [2, 0]];
    this.ais = RIVALS.map((r, i) => {
      const sh = new Ship(r.name, { color: r.color, skill: r.skill });
      sh.reset(slots[i][0], slots[i][1]);
      sh.rec = world.makeShip(r.color, r.accent);
      this.ships.push(sh);
      return new AIDriver(sh, rand);
    });
    this.ships.forEach((s) => world.placeShip(s.rec, s, this.track));

    this.state = 'countdown';
    this.cdStart = audio.ctx.currentTime;
    this.cdBeat = -1;
    this.time = 0;
    this.finishedAt = null;
    this.results = null;
    this.msg = { text: '', t: 0 };
    this.shake = 0;
    this.camPos = null;
    this.pov = 0;
    this.pintActive = false;
    this.acc = 0;
    this.lastBeatIdx = -1;
    $('results').classList.add('hidden');
    $('countdown').classList.remove('hidden');
    this.songOffset = audio.song ? audio.song.offset : 0;
  }

  stop() {
    $('cockpit').style.opacity = '0';
    this.audio.stop();
    this.world.clearShips();
  }

  flash(text, t = 1.2) { this.msg.text = text; this.msg.t = t; }

  playerInput() {
    const k = this.keys;
    const left = k.ArrowLeft || k.KeyA, right = k.ArrowRight || k.KeyD;
    const up = k.ArrowUp || k.KeyW, down = k.ArrowDown || k.KeyS;
    return {
      steer: (right ? 1 : 0) - (left ? 1 : 0),
      speedMul: 1 + (up ? 0.25 : 0) - (down ? 0.45 : 0),
      trick: !!((k.Space && this.spaceFresh) || k.ShiftLeft || k.ShiftRight),
      hop: (() => { const h = this.hopQueued; this.hopQueued = false; return h; })(),
    };
  }

  update(dt) {
    dt = Math.min(dt, 0.05);
    const audio = this.audio, track = this.track;
    const beatDur = audio.beatDur;

    if (this.state === 'countdown') {
      const el = audio.ctx.currentTime - this.cdStart;
      const b = Math.floor(el / beatDur);
      if (b !== this.cdBeat) {
        this.cdBeat = b;
        if (b < 3) { audio.blip(660, 0.15, 0.3); $('countdown').textContent = String(3 - b); }
        else if (b === 3) { audio.blip(1320, 0.4, 0.35); $('countdown').textContent = 'GO'; }
      }
      // GO lands on beat 4: kick the music in so the first beat hits with the green light
      if (el >= beatDur * 4 - 0.02) {
        this.state = 'racing';
        audio.play(this.songOffset, { loop: true });
        this.time = 0;
        this.ships.forEach((s) => { s.vs = V0 * 0.55; });
        this.flash('GO!', 0.8);
        setTimeout(() => $('countdown').classList.add('hidden'), 600);
      }
    }

    if (this.state === 'racing' || this.state === 'finished') {
      this.time += dt;
      const ts = this.ts;
      this.acc += dt * ts;
      let guard = 0;
      while (this.acc >= SIM_STEP && guard++ < 8) { this.acc -= SIM_STEP; this.simStep(SIM_STEP); }
    } else {
      // gentle idle bob on the grid
      this.ships.forEach((s) => { s.step(0.0001, { steer: 0, speedMul: 0, trick: false }, track); s.vs = 0; s.events.length = 0; });
    }

    this.ships.forEach((s) => this.world.placeShip(s.rec, s, track));
    this.effects(dt);
    this.camera(dt);
    this.updateAudio(dt);
    this.updateHud();

    const phase = audio.playing ? audio.beatPhase() : 0.5;
    this.world.update(dt, phase, this.world.camera.position);
    this.world.render();
  }

  /** The song says "in moderation": any pint boost ends right there. */
  checkCues() {
    const a = this.audio, song = a.song;
    if (!song || !this.modCues.length || !a.playing) return;
    const beat = ((a.songTime() - song.offset) * song.bpm) / 60;
    if (beat < this.lastBeat) this.lastBeat = beat - 0.01;      // song looped
    for (const c of this.modCues) {
      if (c > this.lastBeat && c <= beat && this.pintActive) {
        this.pintActive = false;
        this.player.pintHold = 0;
        this.player.boostEnv = Math.min(this.player.boostEnv, 0.1);
        this.flash('…IN MODERATION', 1.4);
      }
    }
    this.lastBeat = beat;
  }

  simStep(dt) {
    const track = this.track, P = this.player;
    this.checkCues();
    for (const d of this.ais) {
      const inp = d.control(track, P.s, dt, this.time);
      d.ship.step(dt, inp, track);
    }
    P.step(dt, this.state === 'finished' ? { steer: 0, speedMul: 0.3, trick: false } : this.playerInput(), track);
    for (let i = 0; i < this.ships.length; i++) for (let j = i + 1; j < this.ships.length; j++) collideShips(this.ships[i], this.ships[j], dt);

    for (const sh of this.ships) {
      for (const e of sh.events) {
        if (sh === P) this.playerEvent(e);
        if (e.type === 'finish') {
          sh.finishTime = this.time;
          if (sh === P) { this.state = 'finished'; this.finishedAt = this.time; this.audio.fanfare?.(); this.audio.finishFanfare(); this.audio.fadeOut(4); this.flash('FINISH!', 3); }
        }
      }
      sh.events.length = 0;
    }
    if (this.state === 'finished' && !this.results && this.time - this.finishedAt > 1.6) this.showResults();
  }

  playerEvent(e) {
    const a = this.audio;
    switch (e.type) {
      case 'boost': a.boostHit(); this.flash('BOOST!', 0.7); break;
      case 'hop': a.blip(520, 0.08, 0.14); break;
      case 'pickup':
        if (e.kind === 'pint') {
          this.pintCount++; this.pintActive = true;
          a.playSample('drink', 1);
          this.flash('🍺 DRINK!  +BOOST', 1.2);
          this.burst(this.player, [0.96, 0.9, 0.8], 18);
        } else if (e.kind === 'wallpad') { a.boostHit(); this.flash('WALL BOOST!', 0.7); }
        else { a.blip(1175, 0.07, 0.18); }
        break;
      case 'crash': a.crashHit(1); this.shake = 1; this.flash(e.why === 'botched' ? 'BAD LANDING' : 'CRASH!', 1); this.burst(this.player, [1, 0.3, 0.2], 24); break;
      case 'respawn': a.crashHit(1); this.shake = 1; this.flash('OFF TRACK!', 1.2); break;
      case 'land': a.landHit(clamp(e.impact / 12, 0.2, 1)); this.shake = Math.max(this.shake, clamp(e.impact / 20, 0, 0.6)); break;
      case 'scrape': a.bumpHit(); break;
      case 'bump': a.bumpHit(); this.shake = Math.max(this.shake, 0.4); break;
      case 'trick': a.trickHit(e.spins); this.flash(`TRICK x${e.spins}  +BOOST`, 1.5); break;
      default: break;
    }
  }

  burst(sh, col, n) {
    const p = this.track.worldPos(sh.s, sh.x, sh.y);
    for (let i = 0; i < n; i++) {
      this.world.particles.emit(p.x, p.y, p.z, (Math.random() - 0.5) * 14, Math.random() * 9, (Math.random() - 0.5) * 14, col, 0.5 + Math.random() * 0.5);
    }
  }

  effects(dt) {
    const w = this.world, tr = this.track;
    for (const sh of this.ships) {
      const S = tr.sample(sh.s);
      const back = tr.worldPos(sh.s - 2.4, sh.x, sh.y);
      const boosting = sh.boostEnv > 0.1;
      const n = boosting ? 3 : 1;
      for (let i = 0; i < n; i++) {
        if (Math.random() < (sh.isPlayer ? 0.9 : 0.5)) {
          w.particles.emit(back.x, back.y, back.z, (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 1.5, (Math.random() - 0.5) * 2,
            boosting ? [1, 0.85, 0.1] : [0.2, 0.9, 1], 0.35);
        }
      }
      if (sh.scraping > 0.4 && Math.random() < 0.8) {
        const side = tr.worldPos(sh.s, sh.x + Math.sign(sh.x) * 1.2, sh.y);
        w.particles.emit(side.x, side.y, side.z, (Math.random() - 0.5) * 6, 2 + Math.random() * 4, (Math.random() - 0.5) * 6, [1, 0.7, 0.2], 0.3);
      }
      if (sh.wallRide > 0.5 && Math.random() < 0.7) {
        const p = tr.worldPos(sh.s, sh.x, sh.y - 0.6);
        w.particles.emit(p.x, p.y, p.z, (Math.random() - 0.5) * 3, Math.random() * 2, (Math.random() - 0.5) * 3, [0.7, 1, 0.1], 0.4);
      }
      void S;
    }
  }

  camera(dt) {
    const P = this.player, cam = this.world.camera, tr = this.track;
    const S = tr.sample(P.s);
    const yaw = S.yaw;
    const fwd = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
    const pos = tr.worldPos(P.s, P.x * 0.7, P.y);
    const base = new THREE.Vector3(pos.x, pos.y, pos.z);
    const speed01 = clamp(P.vs / (V0 * 1.6), 0, 1);
    const back = 11 + 3 * P.boostEnv - 2 * speed01;
    const want = base.clone().addScaledVector(fwd, -back);
    want.y += 4.4 + (P.grounded ? 0 : 1.5);
    // driver POV inside wormholes: ease the camera into the cockpit
    const inWorm = ZONE_IDS[S.zone] === 'worm' && this.state !== 'countdown';
    this.pov += ((inWorm ? 1 : 0) - this.pov) * (1 - Math.exp(-dt * (inWorm ? 4 : 7)));
    const cock = base.clone().addScaledVector(fwd, 0.5); cock.y += 0.55;
    const povT = this.pov * this.pov * (3 - 2 * this.pov);
    want.lerp(cock, povT);
    if (!this.camPos) this.camPos = want.clone();
    this.camPos.lerp(want, 1 - Math.exp(-dt * (9 + 14 * povT)));
    P.rec.group.visible = povT < 0.8; P.rec.shadow.visible = povT < 0.8;
    $('cockpit').style.opacity = String(clamp((povT - 0.5) * 2, 0, 1));
    cam.position.copy(this.camPos);
    const look = base.clone().addScaledVector(fwd, 18);
    look.y += 1 + clamp(P.vy * 0.25, -3, 3) * 0.3;
    this.shake = Math.max(0, this.shake - dt * 2.2);
    if (this.shake > 0) cam.position.add(new THREE.Vector3((Math.random() - 0.5), (Math.random() - 0.5), (Math.random() - 0.5)).multiplyScalar(this.shake * 1.4));
    cam.lookAt(look);
    cam.rotateZ(-P.roll * 0.35 + (-P.vx * 0.004));
    cam.fov = 66 + 16 * speed01 + 14 * P.boostEnv + 22 * povT;
    cam.updateProjectionMatrix();
  }

  zoneRunT(S) {
    // progress through the contiguous run of pieces sharing this zone (so risers span several pieces)
    const tr = this.track, pcs = tr.pieces;
    const pi = Math.min(S.piece, pcs.length - 1);
    const z = pcs[pi]?.zone || 'none';
    if (z === 'none') return 0;
    let a = pi, b = pi;
    while (a > 0 && pcs[a - 1].zone === z) a--;
    while (b < pcs.length - 1 && pcs[b + 1].zone === z) b++;
    const s0 = tr.pieceRange(a)[0], s1 = tr.pieceRange(b)[1];
    return clamp((this.player.s - s0) / (s1 - s0), 0, 1);
  }

  updateAudio(dt) {
    if (this.state === 'countdown') return;
    const P = this.player, S = this.track.sample(P.s);
    const pcs = this.track.pieces;
    const pz = pcs[Math.min(S.piece, pcs.length - 1)];
    const zone = this.state === 'finished' ? 'none' : (pz ? pz.zone : 'none');
    this.audio.update(dt, {
      speed01: clamp(P.vs / (V0 * 1.6), 0, 1),
      boost: P.boostEnv,
      air: !P.grounded,
      airTime: P.grounded ? 0 : P.airTime,
      crash: P.crashEnv,
      wall: P.wallRide,
      scrape: P.scraping,
      zone, zoneT: this.zoneRunT(S),
      vs: P.vs,
      rivals: this.ais.map((d) => ({ ds: d.ship.s - P.s, dx: d.ship.x - P.x, vs: d.ship.vs })),
    });
  }

  ranking() {
    return this.ships.slice().sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.s - a.s;
    });
  }

  showResults() {
    const rank = this.ranking();
    this.results = rank;
    const rows = rank.map((s, i) => `<tr class="${s.isPlayer ? 'me' : ''}"><td>${i + 1}</td><td>${s.name}</td><td>${s.finished ? fmtTimeMs(s.finishTime) : 'DNF'}</td><td>${s.trickScore || ''}</td></tr>`).join('');
    $('results-body').innerHTML = `<table><thead><tr><th>POS</th><th>PILOT</th><th>TIME</th><th>TRICKS</th></tr></thead><tbody>${rows}</tbody></table>`;
    $('results').classList.remove('hidden');
  }

  updateHud() {
    const P = this.player, tr = this.track, rank = this.ranking();
    const pos = rank.indexOf(P) + 1;
    $('hud-speed').textContent = String(Math.round(P.vs * this.ts * 7)).padStart(3, '0');
    $('hud-pos').textContent = `${pos}/${this.ships.length}`;
    $('hud-pints-box').classList.toggle('hidden', !this.pintTotal);
    $('hud-pints').textContent = `${this.pintCount}/${this.pintTotal}`;
    $('hud-time').textContent = fmtTimeMs(this.state === 'finished' ? P.finishTime : this.time);
    $('hud-boost-fill').style.width = `${Math.round(P.boostEnv * 100)}%`;
    const prog = clamp(P.s / tr.length, 0, 1);
    $('hud-prog-fill').style.width = `${prog * 100}%`;
    const dots = $('hud-dots');
    if (!dots.children.length) this.ships.forEach((s) => { const d = document.createElement('i'); d.style.background = '#' + s.color.toString(16).padStart(6, '0'); if (s.isPlayer) d.className = 'me'; dots.appendChild(d); });
    this.ships.forEach((s, i) => { dots.children[i].style.left = `${clamp(s.s / tr.length, 0, 1) * 100}%`; });

    // message + upcoming hazard callout
    this.msg.t = Math.max(0, this.msg.t - 1 / 60);
    const m = $('hud-msg');
    m.textContent = this.msg.t > 0 ? this.msg.text : '';
    // next feature warning
    let next = '';
    for (let pi = tr.pieceIndexAt(P.s); pi < tr.pieces.length; pi++) {
      if (tr.pieceStart[pi] - P.s > 90) break;
      if (tr.pieceStart[pi] - P.s < 4) continue;
      const d = PIECES[tr.pieces[pi].type];
      if (['jump', 'pipe', 'obst', 'pad'].includes(d.kind)) { next = `${d.glyph} ${d.name.toUpperCase()}`; break; }
    }
    $('hud-next').textContent = next;
    const aud = this.audio;
    $('hud-song').textContent = aud.song ? aud.song.name : '';
    $('hud-hint').classList.toggle('dim', this.time > 8);
  }
}
