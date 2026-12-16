import * as THREE from 'three';

const POOL = 160;
const SMOKE_RGB = '14, 10, 20';

/** A soft black puff: opaque in the middle, fading to nothing at the edge. */
function puffTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 2, 32, 32, 31);
  grad.addColorStop(0, `rgba(${SMOKE_RGB}, 0.95)`);
  grad.addColorStop(0.55, `rgba(${SMOKE_RGB}, 0.6)`);
  grad.addColorStop(1, `rgba(${SMOKE_RGB}, 0)`);
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

/**
 * Black smoke: a pool of camera-facing puffs that drift, slow down, swell and fade.
 * Used for the pint exhaust and for any ship that has been slowed.
 */
export class Smoke {
  constructor(scene) {
    const map = puffTexture();
    this.puffs = Array.from({ length: POOL }, () => {
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, fog: false }));
      sprite.visible = false;
      sprite.userData = { age: 0, life: 0, vx: 0, vy: 0, vz: 0, size: 1, grow: 1 };
      scene.add(sprite);
      return sprite;
    });
    this.next = 0;
  }

  /** One puff at (x, y, z) moving at (vx, vy, vz), starting `size` wide and swelling by `grow` times. */
  emit(x, y, z, vx, vy, vz, size, life, grow = 2.6) {
    const sprite = this.puffs[this.next];
    this.next = (this.next + 1) % POOL;
    sprite.position.set(x, y, z);
    Object.assign(sprite.userData, { age: 0, life, vx, vy, vz, size, grow });
    sprite.visible = true;
  }

  update(dt) {
    for (const sprite of this.puffs) {
      if (!sprite.visible) continue;
      const d = sprite.userData;
      d.age += dt;
      if (d.age >= d.life) { sprite.visible = false; continue; }
      const t = d.age / d.life, drag = Math.exp(-dt * 1.6);
      d.vx *= drag; d.vy = d.vy * drag + dt * 1.2; d.vz *= drag;           // slows down and rises a little
      sprite.position.x += d.vx * dt; sprite.position.y += d.vy * dt; sprite.position.z += d.vz * dt;
      sprite.scale.setScalar(d.size * (1 + (d.grow - 1) * Math.sqrt(t)));
      sprite.material.opacity = (1 - t) * Math.min(0.7, t * 8 + 0.3);
    }
  }
}
