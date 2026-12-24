import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TimelineWindow } from '../src/ui/timelineWindow.js';
import { pinch } from '../src/ui/pointerGestures.js';
import { framePoints } from '../src/ui/framing.js';

const near = (a, b, message) => assert.ok(Math.abs(a - b) < 1e-6, `${message ?? ''} ${a} vs ${b}`);

test('the timeline opens on the whole song unless told otherwise, and a new song starts again', () => {
  const w = new TimelineWindow();
  w.fit(200);
  assert.ok(w.whole);
  near(w.toX(50, 400), 100);
  w.fit(300, 15);
  assert.deepEqual([w.start, w.span, w.whole], [0, 15, false]);
  w.show(100);
  w.fit(300, 15);
  assert.equal(w.start, 100, 'the same song keeps its place');
});

test('zooming the timeline keeps the time under the fingers still, and stops at the ends', () => {
  const w = new TimelineWindow();
  w.fit(200);
  w.show(50, 40);
  const t = w.toTime(300, 400);
  w.zoomAt(300, 400, 2);
  near(w.span, 20);
  near(w.toTime(300, 400), t);
  w.zoomAt(200, 400, 1000);
  assert.equal(w.span, 4, 'as close as it goes');
  w.zoomAt(200, 400, 0.0001);
  assert.deepEqual([w.start, w.span], [0, 200]);
  w.show(-50, 10); assert.equal(w.start, 0);
  w.show(900, 10); assert.equal(w.end, 200);
});

test('revealing a piece scrolls only when it has to', () => {
  const w = new TimelineWindow();
  w.fit(200);
  w.show(50, 20);
  w.reveal(58, 60); assert.equal(w.start, 50);
  w.reveal(90, 91); assert.ok(w.start < 90 && w.end > 91);
  w.reveal(10, 11); assert.ok(w.start < 10 && w.end > 11);
  w.reveal(199, 200); assert.equal(w.end, 200);
});

test('a pinch is how far the fingers spread and where their middle went', () => {
  const p = pinch([{ x: 0, y: 0 }, { x: 100, y: 0 }], [{ x: 10, y: 20 }, { x: 210, y: 20 }]);
  assert.deepEqual(p, { scale: 2, dx: 60, dy: 20, x: 110, y: 20 });
});

test('fitting the view gets every point on the screen, tall or wide, with a long track along the longer side', () => {
  const long = Array.from({ length: 60 }, (_, i) => [i * 40, (i % 5) * 6, i * 25]);
  const fov = 55 * Math.PI / 180, elevation = 0.95;
  const seen = [0.6, 2.2].map((aspect) => {
    const { centre, azimuth, distance } = framePoints(long, { elevation, fov, aspect });
    for (const p of long) {
      const [x, y, z] = p.map((v, k) => v - centre[k]);
      const out = x * Math.sin(azimuth) + z * Math.cos(azimuth);
      const depth = distance - (out * Math.cos(elevation) + y * Math.sin(elevation));
      assert.ok(depth > 0);
      assert.ok(Math.abs(y * Math.cos(elevation) - out * Math.sin(elevation)) / depth <= Math.tan(fov / 2), 'top to bottom');
      assert.ok(Math.abs(x * Math.cos(azimuth) - z * Math.sin(azimuth)) / depth <= Math.tan(fov / 2) * aspect, 'side to side');
    }
    return azimuth;
  });
  const along = Math.atan2(40, 25);
  const across = (azimuth) => Math.abs(Math.sin(along - azimuth));        // 1 = the track runs side to side
  assert.ok(across(seen[0]) < 0.5 && across(seen[1]) > 0.8, seen.map(across).join());
});
