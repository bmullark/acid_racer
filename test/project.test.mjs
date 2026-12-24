import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Project } from '../src/project.js';

test('a file with pieces we do not know is refused, and leaves the track you have alone', () => {
  const project = new Project();
  const before = JSON.stringify(project.toJSON());
  for (const bad of [null, {}, { pieces: [{ type: 'motorway' }] }, { name: 'X', pieces: [{ type: 'straight' }, null] }]) {
    assert.throws(() => project.fromJSON(bad), /Not an Acid Racer track file/);
  }
  assert.equal(JSON.stringify(project.toJSON()), before);
});

test('an unknown zone or item falls back to none', () => {
  const project = new Project();
  project.fromJSON({ pieces: [{ type: 'straight', zone: 'disco', items: 'gold' }] });
  assert.deepEqual(project.pieces, [{ type: 'straight', zone: 'none', items: 'none' }]);
});
