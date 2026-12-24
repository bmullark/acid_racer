# Visitor numbers

It's nice to know if anyone is playing. It's not worth a cookie banner to find out, so the game counts its visitors without cookies, without storing anything on their device, and without handing them over to anybody else. The reasoning is in [decision 044](../decisions/044-cookieless-analytics.md).

## What's counted

| Question | How it's answered |
|---|---|
| How many people? | Visits, and **visitors**: different people per day, added up |
| Where did they come from? | The site that linked to us, or `?ref=name` on a link you handed out yourself |
| What part of the world? | The browser's time zone (`Europe/Dublin`). No IP lookup |
| What did they race? | Every race started: the track, the kind of race, and whether they finished it |
| How long did they stay? | Time with the page actually in view, not left open in a tab behind the shopping |
| Phone or computer? | Whether touch is the main input |

Put `?ref=` on links you share and you'll see which ones earn their keep: `https://acidracer.ie/?ref=linkedin`.

## Reading the numbers

* **In the game:** log in as an admin, tap your name in the footer, then **SITE STATS**.
* **On the server:** `DATA_DIR=/var/lib/acidracer npm run admin -- stats 7` for the last seven days (30 if you don't say).

A few things to keep in mind before celebrating:

* **Someone back tomorrow counts as a new visitor.** That's the price of not following people around, and it's a fair one.
* A server restart does the same, as it forgets the day's salt.
* People on one network with identical browsers can look like one person.
* Bots that admit to being bots are left out. The other kind are not.
* Anyone whose browser sends Do Not Track or Global Privacy Control isn't counted at all, so the real figure is a bit higher.

## How it works

Separately from all this, the server keeps addresses in memory for up to an hour or so to enforce its [rate limits](../decisions/045-rate-limits.md). They're never written to the database.

`src/net/visit.js` makes up a random id when the page loads and keeps it in memory, so it's gone when the tab is. It tells the server about the visit, each race, and the time in view: once a minute, and whenever the page is hidden, since a phone will often kill a tab without a word.

`server/analytics.js` checks everything it's sent, caps what one visitor can add in a day, and works out who's who with `SHA-256(salt + IP + browser)`. The salt is random, lives only in memory, and is thrown out at midnight UTC. Without it the hash can't be tied back to anyone, or matched to the next day's. Visits are deleted after 400 days.

| Endpoint | What it does |
|---|---|
| `POST /api/visits` | Starts a visit, or updates how long it has lasted |
| `POST /api/visits/:id/plays` | A race started or finished |
| `GET /api/stats?days=n` | The report. Admins only |

The **PRIVACY** page in the footer says all this to players in plain English. If you change what's collected, change that too (`src/ui/menu/privacyScreen.js`).
