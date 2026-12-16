# 014. Races travel as a compact binary share code in the URL hash

**Status:** Accepted

## Context

Sharing should work with no server on any static host, and the format has to survive the game gaining pieces.

## Decision

`share/trackCodec.js` packs version, theme, weapon, cost, colour overrides, name, song id, BPM and 2 bytes per piece (type 6 bits, zone 3, item 4) into URL-safe base64. 170 pieces is under 600 characters. The link is `#race=<code>`; on load `main.js` decodes it, replaces the project, and still loads the named song if it is in the library (else the demo). **The order of `PIECES`, `ZONES`, `ITEMS`, `THEMES` and `WEAPONS` is part of the format**: only ever append; `test/share.test.mjs` pins it.

## Consequences

* No backend needed for sharing; a code never contains audio.
* Limits: 64 piece types, 8 zones, 16 items, 1000 pieces. Changing a width means bumping the version byte and keeping the old reader.
* Names are decoded from the code, so any place that shows them must treat them as untrusted text.

## Alternatives considered

Plain JSON in the URL (4-5x longer); compression streams (async, more code for little gain).
