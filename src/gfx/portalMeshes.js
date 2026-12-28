import * as THREE from 'three';
import { HEX } from './palette.js';

/**
 * The pills a builder can place (items 'cherry', 'tablet' and 'ghost'): thick pressed tablets, each with its own
 * imprint stamped into both faces. Touching one starts its warp - see sim/ship.js enterPortal.
 * They are small and off-centre: aim for them. The stronger the pill, the bigger it is.
 */
const FACE = 64;                       // pixels across the face texture: chunky, like everything else here
const RADIUS = 1.7;
const HALF_THICK = 0.55;
const BEVEL = 0.28;
const SPECKLES = 90;
const ROCK = 0.65;                     // how far it turns either way (radians): enough to see that it's a pill, never edge-on

const css = (hex, k = 1) => new THREE.Color(hex).multiplyScalar(k).getStyle();

/** Imprints, drawn on a -1..1 square with y up. */
const IMPRINTS = {
  cherry(c) {
    c.lineWidth = 0.11;
    c.beginPath(); c.moveTo(-0.32, -0.1); c.quadraticCurveTo(-0.2, 0.4, 0.18, 0.62); c.quadraticCurveTo(0.34, 0.3, 0.34, -0.18); c.stroke();
    c.beginPath(); c.ellipse(0.42, 0.56, 0.26, 0.12, -0.35, 0, Math.PI * 2); c.fill();
    for (const [x, y] of [[-0.34, -0.32], [0.34, -0.4]]) { c.beginPath(); c.arc(x, y, 0.27, 0, Math.PI * 2); c.fill(); }
  },
  tablet(c) {                          // three diamonds meeting in the middle
    for (let k = 0; k < 3; k++) {
      c.save(); c.rotate((k * Math.PI * 2) / 3);
      c.beginPath(); c.moveTo(0, 0.04); c.lineTo(0.2, 0.36); c.lineTo(0, 0.68); c.lineTo(-0.2, 0.36); c.fill();
      c.restore();
    }
  },
  ghost(c) {                           // a bedsheet with its arms up, not an arcade ghost
    c.beginPath(); c.moveTo(-0.3, -0.62);
    c.quadraticCurveTo(-0.22, -0.2, -0.32, 0.02); c.lineTo(-0.62, 0.16); c.lineTo(-0.56, 0.32); c.lineTo(-0.28, 0.24);
    c.bezierCurveTo(-0.3, 0.86, 0.3, 0.86, 0.28, 0.24); c.lineTo(0.56, 0.32); c.lineTo(0.62, 0.16); c.lineTo(0.32, 0.02);
    c.quadraticCurveTo(0.24, -0.3, 0.44, -0.66); c.quadraticCurveTo(0.14, -0.48, 0.04, -0.62); c.quadraticCurveTo(-0.1, -0.48, -0.3, -0.62);
    c.fill();
    c.globalCompositeOperation = 'destination-out';
    for (const x of [-0.11, 0.11]) { c.beginPath(); c.ellipse(x, 0.36, 0.06, 0.1, 0, 0, Math.PI * 2); c.fill(); }
  },
};

const canvas = () => Object.assign(document.createElement('canvas'), { width: FACE, height: FACE });

/** The imprint in one flat colour, on its own transparent canvas. */
function stamp(style, color) {
  const node = canvas(), c = node.getContext('2d');
  c.setTransform(FACE / 2, 0, 0, -FACE / 2, FACE / 2, FACE / 2);
  c.fillStyle = c.strokeStyle = color;
  IMPRINTS[style](c);
  return node;
}

/** A pill's face: chalky, speckled, the imprint pressed in (lit on its lower right edge, in shade on its upper left). */
function faceTexture(style) {
  const node = canvas(), c = node.getContext('2d'), base = HEX.pill[style];
  c.fillStyle = css(base);
  c.fillRect(0, 0, FACE, FACE);
  for (let k = 0; k < SPECKLES; k++) {
    c.fillStyle = css(base, k % 3 ? 0.8 : 1.25);
    c.fillRect((k * 37) % FACE, (k * k * 11 + k * 5) % FACE, 1, 1);
  }
  c.drawImage(stamp(style, css(HEX.pillShine)), 1, 1);
  c.drawImage(stamp(style, css(base, 0.12)), -1, -1);
  c.drawImage(stamp(style, css(base, 0.38)), 0, 0);
  const texture = new THREE.CanvasTexture(node);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.NearestFilter;
  return texture;
}

/** A soft round glow behind the pill, so it reads from down the road. */
function glowTexture(style) {
  const node = canvas(), c = node.getContext('2d'), fade = c.createRadialGradient(FACE / 2, FACE / 2, 0, FACE / 2, FACE / 2, FACE / 2);
  fade.addColorStop(0.35, css(HEX.pill[style], 0.6));
  fade.addColorStop(1, css(HEX.pill[style], 0));
  c.fillStyle = fade;
  c.fillRect(0, 0, FACE, FACE);
  const texture = new THREE.CanvasTexture(node);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

const SIZE = { cherry: 0.85, tablet: 1, ghost: 1.15 };

const faceGeometry = new THREE.CircleGeometry(RADIUS - BEVEL, 20);
const sideGeometry = new THREE.LatheGeometry([
  [RADIUS - BEVEL, -HALF_THICK], [RADIUS, -HALF_THICK + BEVEL], [RADIUS, HALF_THICK - BEVEL], [RADIUS - BEVEL, HALF_THICK],
].map(([x, y]) => new THREE.Vector2(x, y)), 20).rotateX(Math.PI / 2);
const glowGeometry = new THREE.PlaneGeometry(RADIUS * 4, RADIUS * 4);
const materials = {};                  // per style, made once and shared by every pill

function materialsFor(style) {
  return materials[style] ??= {
    face: new THREE.MeshBasicMaterial({ map: faceTexture(style) }),
    side: new THREE.MeshLambertMaterial({ color: HEX.pill[style], flatShading: true, side: THREE.DoubleSide }),
    glow: new THREE.MeshBasicMaterial({ map: glowTexture(style), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
  };
}

export function buildPortal(style) {
  const { face, side, glow } = materialsFor(style);
  const pill = new THREE.Group();
  pill.name = 'pill';
  const front = new THREE.Mesh(faceGeometry, face), back = new THREE.Mesh(faceGeometry, face);
  front.position.z = HALF_THICK;
  back.position.z = -HALF_THICK;
  back.rotation.y = Math.PI;
  pill.add(front, back, new THREE.Mesh(sideGeometry, side));
  const g = new THREE.Group(), halo = new THREE.Mesh(glowGeometry, glow);
  halo.position.z = -HALF_THICK * 2;
  g.add(halo, pill);
  g.scale.setScalar(SIZE[style]);
  return g;
}

/** Bob, and rock from side to side so the thickness shows. */
export function animatePortal(group, base, seconds, id) {
  group.position.y = base + Math.sin(seconds * 2.2 + id) * 0.4;
  const pill = group.getObjectByName('pill');
  pill.rotation.y = Math.sin(seconds * 1.6 + id) * ROCK;
  pill.rotation.z = Math.sin(seconds * 1.1 + id) * 0.12;
}
