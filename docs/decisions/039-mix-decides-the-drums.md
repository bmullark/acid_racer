# 039. When a set and its bounce disagree, the bounce decides the drums; rooms race leagues

## Context

John B Keane races to `moderation.mp3`, but its events come from `Acid_1.als`. Comparing the mix's low end bar by bar with the set's kick and bass showed they disagree in the first half: in the mix the kick comes in at bar 18 (the set says 13, under a filter sweep) and the first break is bars 69-82 (the set says 77-84, while the "drink" calls play over the break in the mix). The generated track put its first break eight bars late. Matching the drink and moderation samples against the mix showed the cues *do* line up with the set, so only the drums and bass were wrong. No backup of the set matches the mix either; the difference is probably automation the importer cannot read.

Separately, a private room could only race one track at a time and could only rematch it: changing track meant leaving and opening a new room, and there was no league.

## Decision

* `import-song --fit-drums` (`tools/lib/fitToMix.mjs`): bars whose low-end RMS is under half the song's median are quiet. Runs of two or more quiet bars lose their kick and bass. Runs of two or more loud bars with no kick get one on every beat. Other roles are left alone. John B Keane uses it.
* It is opt-in. A dry run over the library showed the half-median rule rewrites dozens of bars in songs whose bass comes and goes (Well Below Remix, Drowsie Maggie), where the set is right.
* A private room's host can change the track in the lobby *or after the results* (`setCourse` resets the room), and can start a league over library ids (`league { songs }`, or `league` on `create`). The server keeps the league (`server/roomLeague.js`, wrapping `race/league.js` with player ids instead of characters) and sends its table on every `room` message. The host's REMATCH becomes the league's next race.

## Consequences

* John B Keane's breaks and drops now follow the mix. Its events and layout were regenerated.
* A low-end rule can misread a filtered intro or a sub-heavy break; the importer prints the bars it changed so it can be checked by ear.
* League points online come from the room's finishing order, which trusts clients' finish times like everything else in a friends-grade room.
* Public lobbies are unchanged: they still pick their own tracks.
