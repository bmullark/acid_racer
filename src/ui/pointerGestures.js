const TAP_SLOP = { mouse: 5, touch: 12 };      // a finger wobbles more than a mouse does

/** How two fingers moved: `scale` (over 1 = spread apart) and the shift and position of their midpoint. Pure. */
export function pinch([a0, b0], [a1, b1]) {
  const gap = (a, b) => Math.max(1, Math.hypot(a.x - b.x, a.y - b.y));
  const x = (a1.x + b1.x) / 2, y = (a1.y + b1.y) / 2;
  return { scale: gap(a1, b1) / gap(a0, b0), dx: x - (a0.x + b0.x) / 2, dy: y - (a0.y + b0.y) / 2, x, y };
}

/**
 * Turn an element's pointer events into taps, one-pointer drags and two-finger pinches.
 *   onTap(e)          pressed and let go without moving
 *   onDrag(dx, dy, e)
 *   onPinch({ scale, dx, dy, x, y })   x, y: the midpoint in client coordinates
 *   onHover(e)        a mouse moving with nothing pressed
 */
export function bindPointerGestures(node, { isActive = () => true, onTap, onDrag, onPinch, onHover = () => {} }) {
  const down = new Map();             // pointerId -> { x, y }
  let moved = 0;
  const release = (e) => down.delete(e.pointerId);

  node.addEventListener('pointerdown', (e) => {
    if (!isActive()) return;
    try { node.setPointerCapture(e.pointerId); } catch (err) { /* the pointer has already gone */ }
    if (!down.size) moved = 0;
    down.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (down.size > 1) moved = Infinity;            // a pinch never ends in a tap
  });
  node.addEventListener('pointermove', (e) => {
    if (!isActive()) return;
    const from = down.get(e.pointerId);
    if (!from) { if (!down.size) onHover(e); return; }
    const before = [...down.values()].slice(0, 2);
    const to = { x: e.clientX, y: e.clientY };
    down.set(e.pointerId, to);
    const dx = to.x - from.x, dy = to.y - from.y;
    moved += Math.abs(dx) + Math.abs(dy);
    if (down.size === 2) onPinch(pinch(before, [...down.values()]));
    else if (down.size === 1 && moved >= (TAP_SLOP[e.pointerType] ?? TAP_SLOP.mouse)) onDrag(dx, dy, e);
  });
  node.addEventListener('pointerup', (e) => {
    if (!down.has(e.pointerId)) return;
    release(e);
    if (isActive() && !down.size && moved < (TAP_SLOP[e.pointerType] ?? TAP_SLOP.mouse)) onTap(e);
  });
  for (const type of ['pointercancel', 'lostpointercapture']) node.addEventListener(type, release);
}
