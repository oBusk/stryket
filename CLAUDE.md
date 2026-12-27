## Agent skills

### Issue tracker

Issues and specs live in GitHub Issues on `oBusk/stryket`, via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

The five default labels: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.

### Naming

When starting work on a ticket, once you've read its title and before the first commit:

- Rename the session to `#<number> <ticket title>`.
- If the branch name was auto-generated (`claude/...`) and hasn't been pushed, rename it with `git branch -m <number>-<short-slug>`.
    - Except in cloud sessions (`CLAUDE_CODE_REMOTE=true`): keep the assigned branch name, since only that branch may be pushed.

### Running the app

`pnpm dev` gets the current round from Svenska Spel, which only has an open round part of the week. To test the state that the live API doesn't have right now, or when it can't be reached:

- `pnpm dev:round`: a saved round that is always open.
- `pnpm dev:no-round`: no round is open.

To see which state is live, run `curl https://api.www.svenskaspel.se/draw/1/stryktipset/draws`. `draws` is empty when no round is open.
