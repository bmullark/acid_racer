import test from 'node:test';
import assert from 'node:assert/strict';
import { loudBars, fitDrumsToMix } from '../tools/lib/fitToMix.mjs';

const fourToTheFloor = (fromBar, toBar) => Array.from({ length: (toBar - fromBar) * 4 }, (_, i) => ({ beat: fromBar * 4 + i }));

test('loudBars: bars with at least half the median low end', () => {
  assert.deepEqual(loudBars([10, 80, 80, 39, 41, 80]), [false, true, true, false, true, true]);
});

test('fitDrumsToMix: kick and bass leave a break the mix has but the set does not', () => {
  const loud = [true, true, false, false, true, true];
  const { byRole, silenced, filled } = fitDrumsToMix({ kick: fourToTheFloor(0, 6), bass: [{ beat: 9 }, { beat: 17 }], hat: [{ beat: 9 }] }, loud);
  assert.deepEqual(silenced, [[2, 4]]);
  assert.deepEqual(filled, []);
  assert.ok(byRole.kick.every((o) => o.beat < 8 || o.beat >= 16));
  assert.deepEqual(byRole.bass, [{ beat: 17 }]);
  assert.deepEqual(byRole.hat, [{ beat: 9 }], 'other roles are untouched');
});

test('fitDrumsToMix: loud bars the set leaves empty get a kick on every beat', () => {
  const { byRole, filled } = fitDrumsToMix({ kick: fourToTheFloor(0, 2) }, [true, true, true, true]);
  assert.deepEqual(filled, [[2, 4]]);
  assert.deepEqual(byRole.kick.map((o) => o.beat), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]);
});

test('fitDrumsToMix: a single odd bar is a fill, not an arrangement change', () => {
  const { silenced, filled } = fitDrumsToMix({ kick: fourToTheFloor(0, 3) }, [true, false, true, true, false, true]);
  assert.deepEqual(silenced, []);
  assert.deepEqual(filled, []);
});
