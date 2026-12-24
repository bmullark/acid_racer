# 044. Count visitors without cookies, on our own server

**Status:** Accepted

## Context

We want to know how many people visit, where they come from, what they race and how long they stay. We don't want a cookie banner in front of a racing game, or to send players' details to an advertising company.

Irish and EU rules ask for consent before storing or reading non-essential information on someone's device. Separately, GDPR covers personal data, and an IP address counts.

## Decision

* **Nothing is stored on the device.** A visit's id is random and lives in the page's memory.
* **Visitors are told apart by a hash with a daily salt.** The salt is random, never written down, and replaced at midnight UTC. No IP address or browser string is stored. Plausible and similar tools take the same approach.
* **Country comes from the time zone**, not an IP lookup.
* **It runs in the race API we already have**, in the same SQLite file. There is no new dependency and no third party.
* **Do Not Track and Global Privacy Control are honoured**: nothing is sent.
* **A plain-English PRIVACY page** says what's counted.
* **The font moved in-house.** Google Fonts was being sent every visitor's IP address, which made a nonsense of the rest of it.
* **nginx's access log is off** for the site, for the same reason.

## Consequences

* There are no "monthly unique" figures, only daily ones added up. We can't recognise a returning player, by design.
* This is a considered reading of the rules and not legal advice. Regulators differ on how much a script may read from a browser (the time zone and referrer, here) without asking. If that ever bites, both can go and the counts still work.

## Alternatives considered

* **Google Analytics:** needs consent, and shares data with a third party.
* **Plausible, Umami or GoatCounter:** all good. Hosted costs money; self-hosted is another service to mind. None of them know what a race is without custom events.
* **Reading the nginx logs:** no code at all, but it means keeping IP addresses and says nothing about what was raced.
