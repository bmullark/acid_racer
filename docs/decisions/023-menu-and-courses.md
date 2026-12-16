# 023. A menu, and races run on Courses rather than on the builder's project

**Status:** Accepted

## Context

The landing page should be a RACE / BUILD TRACK menu, with the six library tracks as the default races, a league, and a racer choice. Until now a race always ran on the builder's current project, so picking a library track meant overwriting the track being built.

## Decision

A `Course` (`race/course.js`) bundles what a race needs: pieces, cues, instrument events, theme, weapon. A race starts from a setup `{ course, character, league?, from? }`. The builder's RACE button wraps the project in a Course; the menu builds Courses from `song.json` + `events.json` (`courseFromSong`) without touching the project. Library songs are loaded through `loadSongAssets`, which touches only the audio engine. The menu is a small `Menu` class with one module per screen; the world behind it shows the chosen track turning slowly.

## Consequences

* The builder's work is never overwritten by racing a library track.
* A race's audio is whatever the audio engine holds, so a track is loaded when chosen (before the racer screen), not when the race starts.
* Each song's world (theme) comes from the importer's `--theme`, and the index carries `bpm`, `beats` and `theme` for the track cards.
* A league records finishing order by racer id; an exit mid-league leaves the league in memory but unreachable.

## Alternatives considered

Loading the library track into the project (clobbers the builder); a router/framework for the screens (heavier than five small modules).
