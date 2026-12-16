/** Ship-vs-ship contact: a cheap capsule check in track space. */
export function collideShips(a, b, dt) {
  a.bumpCool -= dt; b.bumpCool -= dt;
  const ds = a.s - b.s, dx = a.x - b.x;
  if (Math.abs(ds) >= 3.4 || Math.abs(dx) >= 2.6 || Math.abs(a.y - b.y) >= 3) return;

  const push = (2.6 - Math.abs(dx)) * 0.5;
  const dir = dx >= 0 ? 1 : -1;
  a.x += dir * push; b.x -= dir * push;
  a.vx += dir * 6; b.vx -= dir * 6;
  const front = ds > 0 ? a : b, back = ds > 0 ? b : a;
  back.vs *= 0.97;
  front.vs *= 1.01;
  if (a.bumpCool <= 0 && b.bumpCool <= 0) {
    a.bumpCool = b.bumpCool = 0.4;
    const bump = { type: 'bump' };
    a.events.push(bump); b.events.push(bump);
  }
}
