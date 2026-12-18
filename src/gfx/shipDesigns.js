import * as THREE from 'three';

/**
 * The craft designs. Each builder adds its parts to `group` and returns where the exhaust flames sit:
 * `{ flameZ, flameX: [x, ...] }` (z is the back of the hull; the nose points to -z). A design is chosen by
 * `look.design` in characters.js; sizes are scaled afterwards by `look.width` / `look.length`.
 */
const lambert = (color) => new THREE.MeshLambertMaterial({ color, flatShading: true });
const box = (w, h, d, material, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material); m.position.set(x, y, z); return m; };
/** A 4-sided cone lying along z with its point forward (-z). */
const nose = (radius, length, material, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(new THREE.ConeGeometry(radius, length, 4).rotateX(-Math.PI / 2).rotateZ(Math.PI / 4), material);
  m.position.set(x, y, z);
  return m;
};
const canopyMaterial = () => new THREE.MeshLambertMaterial({ color: 0x0a1020, flatShading: true, emissive: 0x112244 });

/** The classic: a flat arrow with swept wings and tail fins. */
function dart(group, color, accent, look) {
  const body = new THREE.Mesh(new THREE.ConeGeometry(1.1, 4.2, 4).rotateX(-Math.PI / 2).rotateZ(Math.PI / 4), lambert(color));
  body.scale.set(1.15 * (look.width ?? 1), 0.45, look.length ?? 1);
  group.add(body);
  const a = lambert(accent);
  for (const side of [-1, 1]) {
    const wing = box(1.9, 0.12, 1.5, a, side * 1.35 * (look.width ?? 1), -0.1, 0.8);
    wing.rotation.set(0, side * -0.45, side * 0.1);
    group.add(wing, box(0.12, 0.7, 0.9, a, side * 0.95, 0.35, 1.4));
  }
  return { flameZ: 2.2, flameX: [0], scaled: true };
}

/** Two long pods floating side by side, joined by a strut, with the cockpit slung between them. */
function twin(group, color, accent) {
  const hull = lambert(color), a = lambert(accent);
  for (const side of [-1, 1]) {
    group.add(box(1.15, 0.7, 3.6, hull, side * 1.6, 0, 0.2), nose(0.62, 1.4, hull, side * 1.6, 0, -2.3));
    group.add(box(0.14, 0.5, 0.8, a, side * 2.1, 0.45, 1.4));                      // a fin on each outer edge
  }
  group.add(box(2.4, 0.16, 0.7, a, 0, -0.05, 0.6));                                // the strut between the pods
  group.add(box(1.0, 0.55, 1.9, a, 0, 0.15, -0.3), box(0.8, 0.4, 0.9, canopyMaterial(), 0, 0.55, -0.55));   // cockpit and its glass
  return { flameZ: 2.0, flameX: [-1.6, 1.6] };
}

/** A flying saucer: a flat disc, a glass dome and a ring of thruster blocks at the back. */
function saucer(group, color, accent) {
  const hull = lambert(color), a = lambert(accent);
  group.add(new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.7, 0.55, 10), hull));
  group.add(new THREE.Mesh(new THREE.CylinderGeometry(2.8, 2.8, 0.1, 10), a).translateY(-0.05));       // the rim
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.95, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), canopyMaterial());
  dome.position.y = 0.28;
  group.add(dome);
  for (const side of [-1, 1]) group.add(box(0.7, 0.45, 1.1, a, side * 1.3, 0, 2.2));
  return { flameZ: 2.7, flameX: [-1.3, 1.3] };
}

/** A long thin needle with small canards, one tall tail fin and two swept boosters. */
function needle(group, color, accent) {
  const hull = lambert(color), a = lambert(accent);
  const body = nose(0.6, 6.4, hull, 0, 0, -0.2);
  body.scale.set(1, 0.7, 1);
  group.add(body, box(2.6, 0.08, 0.7, a, 0, 0, -1.3));                             // canards near the nose
  group.add(box(0.12, 1.3, 1.3, a, 0, 0.7, 2.3));                                  // the tall tail
  for (const side of [-1, 1]) {
    const booster = box(0.45, 0.4, 2.4, a, side * 0.9, -0.05, 2);
    booster.rotation.y = side * 0.12;
    group.add(booster);
  }
  return { flameZ: 3.2, flameX: [-0.9, 0.9] };
}

/** A chunky barge: a boxy hull, a cab on top, and a stout barrel lying along each side. */
function barge(group, color, accent) {
  const hull = lambert(color), a = lambert(accent);
  group.add(box(2.7, 0.9, 3.8, hull, 0, 0, 0.3), nose(1.5, 1.8, hull, 0, 0, -2.5).translateY(0));
  group.add(box(1.5, 0.8, 1.5, a, 0, 0.8, 0.5), box(1.2, 0.35, 0.6, canopyMaterial(), 0, 1.0, -0.15));
  for (const side of [-1, 1]) {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 2.6, 8).rotateX(Math.PI / 2), a);
    barrel.position.set(side * 1.9, -0.05, 0.7);
    group.add(barrel);
  }
  return { flameZ: 2.4, flameX: [0] };
}

export const DESIGNS = { dart, twin, saucer, needle, barge };
export const DESIGN_IDS = Object.keys(DESIGNS);
