# Roadmap

Where things stand, what's still a bit rough, and what's next. The reasoning behind what's already built is in the [decision records](decisions/README.md).

## Where we are

| Area | State |
|---|---|
| Builder | 26 pieces, zones, items, worlds, weapons, undo, autosave, import and export, share links |
| Racing | Hop, tricks, drift, pump track, wall rides, loops and corkscrews, weapons, portals, four AI rivals |
| Music | Reactive mix, zones, song cues, a rhythm layer from the song's own arrangement |
| Songs | Seven, all with generated tracks |
| Online | Private lobbies with links you can keep, public lobbies, leagues, chat, spectating |
| Accounts | Sign up and log in. Admins can edit the default tracks and see visitor numbers |
| Phones | Racing and the menus. The builder still wants a mouse and a decent screen |

## Known limitations

**Racing**
* The AI doesn't go after pints, orbs or portals, and never fires. It's a gentleman about it.
* Ships pass through each other online, and a dropped connection ends your race.
* Pints are placed for someone holding a steady pace, so they drift against the song if you're well ahead or behind.
* The balance between racers was set by feel. It could do with a lot more people playing it.

**Tracks and songs**
* Track generation works from how busy the music is. It has no notion of a chorus.
* Working out which instrument is which is educated guesswork, and `--role` is there for when it guesses wrong.
* Drowsie Maggie is unfinished, and its bounce is older than its project file.
* A long track doesn't fit in the builder's "see the whole track" view.

**Online**
* Times are taken on trust until there are replays to check them against.
* Public lobbies have no name filter and no way to report anyone.

**Loading**
* A first visit waits on the built-in loop being rendered before the menu shows, and on an older phone you'd notice.
* The songs are 9 to 16 MB each and are fully decoded before a race.

## Next

1. **Save and publish tracks with an account** ([039](decisions/039-open-site-accounts-for-saving.md)). Building stays free and open; an account gives you MY TRACKS, a short link and a leaderboard. The race API for it is built but switched off, and needs its own rate limit before it's switched on.
2. **Show the menu straight away**, and render the loop behind it.
3. **A name filter**, before the public lobby gets busy.
4. **AI that plays the game**: goes for pints, takes a portal when the line is easy, and fires back.
5. **Re-bounce Drowsie Maggie** and bring its track up to date.

## Later

* **Replays**, which bring ghosts to race against and times the server can check for itself ([online](architecture/online.md#replays-the-next-step)).
* **Reconnecting** to a race in progress.
* **Tap grades**: a hit button with Perfect and Good, scored per song.
* **A builder that works on a phone.**
* **More terrain**: ceilings, branching routes, moving obstacles.
* **Accessibility**: a reduced-motion option for the warp and smoke, and colour-blind safe worlds.
* **Other people's music.** This needs an uploader agreement, a takedown process and moderation before it needs any code ([032](decisions/032-music-licence.md)).

## Open questions

* Should rivals be able to hurt you once they can fire?
* Should a loop be something you can fail, or stay pure spectacle?
* How much should a leaderboard trust the people on it?
