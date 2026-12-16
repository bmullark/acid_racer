import { PIECE_IDS } from '../sim/pieces.js';
import { ITEMS } from '../sim/pieces.js';
import { ZONE_IDS } from '../sim/zones.js';
import { WEAPON_IDS, DEFAULT_WEAPON } from '../sim/weapons.js';
import { THEME_IDS, CUSTOM_COLORS, hexToRgb, rgbToHex } from '../gfx/themes.js';

/**
 * Share codes: a whole race (pieces, world, weapon, song reference) packed into a
 * few hundred bytes and written as URL-safe base64, so a link like
 *     https://host/#race=AQAAAwAA...
 * carries the track with no server at all. See docs/architecture/online.md.
 *
 * Layout (all bytes):
 *   version | theme | weapon | cost | colourMask | 3 bytes per set colour
 *   | nameLen name | songLen songId | bpm (0 = none, else bpm*10 as 2 bytes)
 *   | pieceCount (2 bytes) | 2 bytes per piece: type(6) zone(3) item(4)
 *
 * The *order* of PIECE_IDS, ZONE_IDS, ITEMS, THEME_IDS and WEAPON_IDS is part of
 * the format: only ever append to those tables (test/share.test.mjs pins them).
 */
export const CODE_VERSION = 1;
const ITEM_IDS = Object.keys(ITEMS);
const MAX_PIECES = 1000;
const encoder = new TextEncoder();
const decoder = new TextDecoder();

class Writer {
  constructor() { this.bytes = []; }
  u8(v) { this.bytes.push(v & 255); }
  u16(v) { this.u8(v >> 8); this.u8(v); }
  text(str) { const b = encoder.encode(str).slice(0, 255); this.u8(b.length); this.bytes.push(...b); }
}

class Reader {
  constructor(bytes) { this.bytes = bytes; this.at = 0; }
  u8() { if (this.at >= this.bytes.length) throw new Error('share code is truncated'); return this.bytes[this.at++]; }
  u16() { return (this.u8() << 8) | this.u8(); }
  text() { const n = this.u8(); const out = this.bytes.slice(this.at, this.at + n); this.at += n; return decoder.decode(out); }
}

const indexOf = (list, value, fallback = 0) => Math.max(0, list.indexOf(value)) || fallback;
const lookup = (list, i, what) => { if (i >= list.length) throw new Error(`share code has an unknown ${what}`); return list[i]; };

/** Project JSON (see Project.toJSON) -> share code string. */
export function encodeRace(spec) {
  const w = new Writer();
  w.u8(CODE_VERSION);
  w.u8(indexOf(THEME_IDS, spec.theme?.preset));
  const weapon = spec.weapon || DEFAULT_WEAPON;
  w.u8(indexOf(WEAPON_IDS, weapon.id));
  w.u8(weapon.cost ?? DEFAULT_WEAPON.cost);
  const custom = spec.theme?.custom || {};
  w.u8(CUSTOM_COLORS.reduce((mask, c, k) => mask | (custom[c.key] ? 1 << k : 0), 0));
  for (const c of CUSTOM_COLORS) if (custom[c.key]) hexToRgb(custom[c.key]).forEach((v) => w.u8(Math.round(v * 255)));
  w.text(spec.name || '');
  w.text(spec.songId || '');
  w.u16(spec.bpmOverride ? Math.round(spec.bpmOverride * 10) : 0);
  w.u16(spec.pieces.length);
  for (const p of spec.pieces) {
    const type = PIECE_IDS.indexOf(p.type);
    if (type < 0) throw new Error(`cannot share unknown piece "${p.type}"`);
    w.u16(type | (indexOf(ZONE_IDS, p.zone) << 6) | (indexOf(ITEM_IDS, p.items) << 9));
  }
  return toBase64Url(Uint8Array.from(w.bytes));
}

/** Share code string -> the object Project.fromJSON accepts. Throws on a bad code. */
export function decodeRace(code) {
  const r = new Reader(fromBase64Url(code));
  const version = r.u8();
  if (version !== CODE_VERSION) throw new Error(`share code version ${version} is not supported`);
  const preset = lookup(THEME_IDS, r.u8(), 'world');
  const weaponId = lookup(WEAPON_IDS, r.u8(), 'weapon');
  const cost = r.u8();
  const mask = r.u8();
  const custom = {};
  CUSTOM_COLORS.forEach((c, k) => { if (mask & (1 << k)) custom[c.key] = rgbToHex([r.u8() / 255, r.u8() / 255, r.u8() / 255]); });
  const name = r.text(), songId = r.text();
  const bpm = r.u16();
  const count = r.u16();
  if (count > MAX_PIECES) throw new Error('share code has too many pieces');
  const pieces = [];
  for (let i = 0; i < count; i++) {
    const word = r.u16();
    pieces.push({
      type: lookup(PIECE_IDS, word & 63, 'piece'),
      zone: lookup(ZONE_IDS, (word >> 6) & 7, 'zone'),
      items: lookup(ITEM_IDS, (word >> 9) & 15, 'item'),
    });
  }
  return { app: 'acid_racer', v: 1, name, songId: songId || null, bpmOverride: bpm ? bpm / 10 : null, theme: { preset, custom }, weapon: { id: weaponId, cost }, pieces };
}

/** Pull a share code out of a URL hash ('#race=...'), or null. */
export function codeFromHash(hash) {
  const m = /[#&]race=([A-Za-z0-9_-]+)/.exec(hash || '');
  return m ? m[1] : null;
}

function toBase64Url(bytes) {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(text) {
  const bin = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}
