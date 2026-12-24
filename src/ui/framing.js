const ANGLES = 24;          // camera headings tried, over half a turn

/**
 * The orbit camera that sees every point: which way to look from (so a long track runs along the longer side of
 * the screen) and the least distance that fits it all. `points` are [x, y, z], `fov` is vertical, in radians;
 * `fill` is how much of the screen the track may take up. Pure.
 * @returns {{centre: number[], azimuth: number, distance: number}}
 */
export function framePoints(points, { elevation, fov, aspect, fill = 0.92 }) {
  const centre = [0, 1, 2].map((k) => {
    const values = points.map((p) => p[k]);
    return (values.reduce((a, b) => Math.min(a, b)) + values.reduce((a, b) => Math.max(a, b))) / 2;
  });
  const up = Math.tan(fov / 2) * fill, across = up * aspect;
  const sinE = Math.sin(elevation), cosE = Math.cos(elevation);
  let best = { distance: Infinity };
  for (let i = 0; i < ANGLES; i++) {
    const azimuth = (i / ANGLES) * Math.PI, sinA = Math.sin(azimuth), cosA = Math.cos(azimuth);
    let distance = 0;
    for (const p of points) {
      const x = p[0] - centre[0], y = p[1] - centre[1], z = p[2] - centre[2];
      const out = x * sinA + z * cosA;                                    // along the ground, toward the camera
      const near = out * cosE + y * sinE;
      distance = Math.max(distance, near + Math.abs(y * cosE - out * sinE) / up, near + Math.abs(x * cosA - z * sinA) / across);
    }
    if (distance < best.distance) best = { centre, azimuth, distance };
  }
  return best;
}
