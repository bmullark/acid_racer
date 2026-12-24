# 039: The site is open to everyone; an account is only for saving and sharing tracks

Status: accepted (supersedes the "behind basic auth" part of [030](030-hetzner-test-deployment.md))

## Context

The whole site sat behind an nginx basic-auth password because it held unreleased music ([030](030-hetzner-test-deployment.md)). A password on the door is a poor way to get people to play a game. Anyone with the link should be able to race. The music licence ([032](032-music-licence.md)) already gives free-listening permission and opts out of AI training and text and data mining.

## Decision

* **No site password** on either name (`deploy/nginx.conf`, `deploy/nginx-acidracer-ie.conf`). The `X-Robots-Tag: noindex` goes too. The `tdm-reservation` header and `robots.txt` crawler blocks stay.
* **Racing, the builder, EXPORT and `#race=` share links need no account.** An account is for keeping and publishing tracks on the server (next: SAVE, MY TRACKS, PUBLISH; see the roadmap).
* **LOG IN and SIGN UP are separate forms** (`ui/auth/authForms.js`). SIGN UP asks for the password twice and checks the server's rules first (`net/authRules.js`, which `server/accounts.js` also imports, so the two cannot drift apart).
* **Where the button lives**: a quiet LOG IN link in the landing page's footer, and a LOG IN button at the top right of the builder's toolbar. The builder button opens the forms in a dialog so the track stays on screen. Logged in, both show the username instead.

## Consequences

* The unreleased songs are public to anyone with the link and can be indexed by search engines. To make the site private again, put the two `auth_basic` lines back.
* The session header stays `X-Acid-Session`. It no longer has to avoid `Authorization`, but changing it would only cost a migration.
* Anyone can now create accounts. Name squatting and sign-up spam are possible. The per-name lockout ([035](035-accounts.md)) does not limit sign-ups by IP yet.
