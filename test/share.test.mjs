import { test } from 'node:test';
import assert from 'node:assert/strict';
import { encodeRace, decodeRace, codeFromHash } from '../src/share/trackCodec.js';
import { PIECE_IDS, ITEMS } from '../src/sim/pieces.js';
import { ZONE_IDS } from '../src/sim/zones.js';
import { THEME_IDS } from '../src/gfx/themes.js';
import { WEAPON_IDS } from '../src/sim/weapons.js';
import { Track } from '../src/sim/track.js';

const sample = {
  name: 'ACID ÉIRE', songId: 'john-b-keane', bpmOverride: 130.5,
  theme: { preset: 'inferno', custom: { sky: '#102030', neon: '#ff00aa' } },
  weapon: { id: 'slick', cost: 4 },
  pieces: [{ type: 'straight', zone: 'none', items: 'none' }, { type: 'loopR', zone: 'worm', items: 'ghost' }, { type: 'sweepL', zone: 'echo', items: 'orbs' }, { type: 'steepup', zone: 'hype', items: 'tablet' }],
};

test('a race survives a share-code round trip', () => {
  const back = decodeRace(encodeRace(sample));
  assert.equal(back.name, sample.name);
  assert.equal(back.songId, 'john-b-keane');
  assert.equal(back.bpmOverride, 130.5);
  assert.deepEqual(back.theme, sample.theme);
  assert.deepEqual(back.weapon, sample.weapon);
  assert.deepEqual(back.pieces, sample.pieces);
});

test('a share code is URL-safe and small', () => {
  const big = { ...sample, pieces: Array.from({ length: 170 }, (_, i) => ({ type: PIECE_IDS[i % PIECE_IDS.length], zone: 'none', items: 'none' })) };
  const code = encodeRace(big);
  assert.match(code, /^[A-Za-z0-9_-]+$/);
  assert.ok(code.length < 600, `${code.length} chars`);
});

test('a decoded race builds a valid track', () => {
  const back = decodeRace(encodeRace(sample));
  assert.ok(new Track(back.pieces).length > 0);
});

test('garbage and unsupported codes throw instead of producing a track', () => {
  assert.throws(() => decodeRace('AAAA'));
  assert.throws(() => decodeRace(''));
  assert.throws(() => decodeRace('_____________'));
});

test('the code is found in a URL hash', () => {
  assert.equal(codeFromHash('#race=abc_-9'), 'abc_-9');
  assert.equal(codeFromHash('#x=1&race=abc'), 'abc');
  assert.equal(codeFromHash(''), null);
});

test('the id tables that define the format only ever grow (append, never reorder)', () => {
  assert.deepEqual(PIECE_IDS.slice(0, 12), ['straight', 'short', 'left45', 'right45', 'left90', 'right90', 'hillup', 'hilldown', 'jump', 'booster', 'wallride', 'gauntlet']);
  assert.deepEqual(PIECE_IDS.slice(12), ['steepup', 'steepdown', 'sweepL', 'sweepR', 'loopR', 'loopL', 'pump', 'sharpL', 'sharpR', 'leap', 'corkR', 'corkL', 'corkTurnL', 'corkTurnR']);
  assert.deepEqual(Object.keys(ITEMS).slice(0, 4), ['none', 'orbs', 'ghost', 'tablet']);
  assert.deepEqual(ZONE_IDS, ['none', 'tunnel', 'echo', 'worm', 'hype']);
  assert.deepEqual(THEME_IDS.slice(0, 5), ['acid', 'ice', 'inferno', 'toxic', 'mono']);
  assert.deepEqual(WEAPON_IDS.slice(0, 3), ['exhaust', 'slick', 'shockwave']);
});
