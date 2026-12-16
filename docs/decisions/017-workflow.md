# 017. Feature branches, `npm run check`, tests and docs with every change

**Status:** Accepted

## Context

A portfolio repo needs a trail a reader can follow, and the author's other projects use the same rules.

## Decision

Work happens on feature branches; nothing is pushed or merged to `main` except the one-time initial baseline when the repo was created. `npm run check` (lint, tests, build) must pass before a commit; sim/tool logic ships with tests; behaviour changes update `docs/`. Audio files are never committed. The rules live in `CLAUDE.md` and `docs/development/standards.md`.

## Consequences

* `main` currently holds the pre-refactor baseline; the refactor, wormhole, terrain, weapons and portals are on the feature branches awaiting a PR.
* The loop that follows from this is: branch, build, check, commit, push the branch, PR.

## Alternatives considered

Trunk-based with direct pushes (rejected by the project rules).
