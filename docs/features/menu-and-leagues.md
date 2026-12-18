# Menu, characters, leagues and challenges

The game opens on a **menu**: **RACE** or **BUILD TRACK**. [Decision 023](../decisions/023-menu-and-courses.md) covers how it hangs together.

## Flow

```
RACE -> QUICK RACE -> choose a track (or a league) -> choose a racer -> race -> results
     -> PRIVATE LOBBY -> open a room or join with a code (online-racing.md)
     -> PUBLIC LOBBY (shows how many are online) -> choose a racer -> matched with strangers
BUILD TRACK -> the builder (RACE ▶ in the builder races that track; MENU goes back)
a challenge link -> banner on the menu -> ACCEPT -> choose a racer -> race
```

* **The landing page** has only RACE and BUILD TRACK. The fullscreen toggle is an icon in the top-right corner, and **MUSIC & CREDITS** is a small link in the footer (licence, sample credits, SoundCloud links: [decision 032](../decisions/032-music-licence.md)).
* **Online count.** Every open tab pings `POST /api/presence` with a random id every 30 s while visible (`net/presence.js`); the server (`server/presence.js`) counts ids heard from in the last 75 s and the PUBLIC LOBBY button shows the number once it reaches 3 (fewer reads as an empty room). No IP or name is kept; a server restart resets it. If the server cannot be reached, no number is shown.
* **Tracks.** One card per song in the library (name, BPM, length, world) plus **YOUR TRACK** (whatever is in the builder). Choosing a track loads its song and shows the track turning behind the menu.
* **Leagues.** **LEAGUE · ALL TRACKS** races every library track, shortest first; **SPRINT LEAGUE** the three shortest. Each race scores 10 / 7 / 5 / 3 / 2 points by finishing order (`race/league.js`); after each one you get a standings table and **NEXT RACE**. Ties go to the most wins. There is no retry mid-league: the points are banked.
* **Racers.** Five characters (below). You drive one; the other four are the AI field, each with their own stats.

## The racers

| Racer | Style | Strong with |
|---|---|---|
| **Paddy Lotsy, the Pintman** | Slow to start, heavy on the stout; a pint already in the tank | Pints (x1.8, and each pint charges twice), bass orbs (x1.5) |
| **Viper Higgins, the Snake** | Fastest and most agile, light on boost | Hat orbs (x1.7), snare (x1.1) |
| **Gerry Hannon, the Yellow Suit** | Quickest to get up to speed | Snare taps (x1.7), wall pads (x1.2) |
| **John B Keane, the Balladeer** | Heavy tank: slow to turn, brutal boost, strongest weapon | Melody notes (x1.8), pints (x1.2) |
| **Performative Pat, the Professional Irishman** | A little extra from every orb; the best trick score | All rhythm orbs (x1.15), ordinary orbs (x1.3), spins |

Each racer has a craft shape (`look.design`, built in `src/gfx/shipDesigns.js`: dart, twin, saucer, needle, barge). Stats (`src/sim/characters.js`): `speed`, `accel`, `handling`, `boost`, `weapon` (slow strength and duration of their weapon), `trick`, `drift` (charge rate), `pump` (worth of a good pump), `startCharge`, and `orb`: a multiplier per pickup kind (`hat`, `tap`, `note`, `sub`, `orb`, `wallpad`, `pint`). The character cards show bars and coloured chips ("HATS x1.7"; dim chips are weaknesses). The data is plain, so adding a racer is a table entry (append; ids travel in challenge links).

## Orbs follow the song

| Colour | Element | What it is |
|---|---|---|
| Green | **Hats** | Small orbs on the off-beat "and", weaving left-right-left (a shuffle) |
| Magenta | **Snare** | Tap pads in alternating lanes |
| Blue | **Melody** | Gems in a lane that follows the pitch |
| Orange | **Bass** | A big orb down the middle, at most every four beats; also charges the weapon (+0.5) |

Plus two things to dodge, only for the player: a **hurdle** (a low bar across the road on a snare hit every so often: hop it) and **slalom cones** (a phrase of pylons in the lane opposite each green orb, so the orbs make you weave). Not every hit gets an object; they are spaced out on purpose. See [Rhythm layer](rhythm.md).

## Challenge links

**COPY CHALLENGE LINK** (on the racer screen) and **CHALLENGE A FRIEND** (on the results card) copy a link like `https://host/#join=<code>`. The code carries the track (a library song by id, or a builder track as a share code), who is challenging, their racer and, from the results card, their time. A friend who opens it lands on the menu with a banner ("BRIAN CHALLENGES YOU: beat 2:30.00"), accepts, picks a racer, and the results card says whether they beat the time. Old `#race=` links open as challenges too.

**A challenge link is asynchronous**: the friend races the same track on their own and tries to beat your time. To race each other at the same moment use **RACE -> PRIVATE LOBBY**: see [Online head-to-head](online-racing.md).

## Files

`ui/menu/` (menu.js and one module per screen: main, race, tracks, character, standings, online, music) · `net/presence.js` + `server/presence.js` (online count) · `race/course.js` (what a race runs on) · `race/league.js` · `app/raceFlow.js` (results buttons, league and challenge verdicts) · `app/challengeLink.js` · `share/challenge.js` · `sim/characters.js` · `race/rivals.js`.
