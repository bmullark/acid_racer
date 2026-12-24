# 017. Feature branches, `npm run check`, tests and docs with every change

**Status:** Accepted

## Context

Six months on, nobody remembers why a thing was done, least of all the person who did it. The project needs a trail you can follow back.

## Decision

Work happens on feature branches; nothing is pushed or merged to `main` except the one-time initial baseline when the repo was created. `npm run check` (lint, tests, build) must pass before a commit; sim/tool logic ships with tests; behaviour changes update `docs/`. Audio files are never committed. The rules live in `CLAUDE.md` and `docs/development/standards.md`.

## Consequences

* Every change arrives as a pull request with its tests and its docs, so the history explains itself.
* The loop that follows from this is: branch, build, check, commit, push the branch, PR.

## Alternatives considered

Trunk-based with direct pushes (rejected by the project rules).
