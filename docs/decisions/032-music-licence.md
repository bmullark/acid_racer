# 032. Code is MIT, the music is all rights reserved with a free-listening permission

**Status:** Accepted

## Context

The site is moving from a password-protected test ([030](030-hetzner-test-deployment.md)) to a public home for the artist's music and a community track builder. The owner is happy for people to hear and download the songs for free, and to link to SoundCloud, but does not want them re-released under someone else's name, registered with Content ID, remixed commercially or used for AI training. Anything a browser can play can be saved, so access control cannot be the protection; terms and evidence are.

## Decision

* **Two licences.** `LICENSE` (MIT) covers the code. `MUSIC-LICENSE.md` covers the songs, their samples and the song data derived from them: all rights reserved, with explicit permission to listen and download for personal use, to play and build tracks in the game, and to share gameplay videos. Everything else needs written permission. Content ID registration and AI/ML training are named.
* **We chose this over Creative Commons BY-NC-ND.** CC licences cannot be withdrawn and say nothing about AI training. "All rights reserved" keeps a future release, sync or label deal open.
* **The text-and-data-mining opt-out is machine-readable** (EU DSM Directive art. 4(3)): `/.well-known/tdmrep.json`, a `tdm-reservation: 1` header in nginx, and `robots.txt` turning away the AI-training crawlers (search engines stay welcome).
* **Credits in the game.** A MUSIC screen on the main menu shows the licence summary. Each library entry can carry a hand-added `soundcloud` URL, shown there and on the results card. `src/app/credits.js` holds the artist name and accepts only https SoundCloud links. The importer merges index entries, so hand-added fields survive a re-import.

## Consequences

* The licence is a statement, not a lock. Enforcement still depends on evidence of authorship (the Ableton sets, stems, dated uploads) and, for US statutory damages, registration with the Copyright Office.
* robots.txt and TDMRep are honoured by reputable crawlers only.
* Songs that sample, remix or arrange other people's work are covered only for the artist's own contribution. The samples are uncleared and the songs stay non-commercial; each is credited in the game (`samples` in index.json) and the licence offers owners prompt removal.
* AI-made parts are disclosed per song (`ai`), because listeners care and the placeholder is meant to be replaced.
