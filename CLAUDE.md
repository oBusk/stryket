## Agent skills

### Issue tracker

Issues and specs live in GitHub Issues on `oBusk/stryket`. Read `docs/agents/issue-tracker.md` before running `gh`: cloud sessions need different commands.

### Triage labels

The five default labels: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.

### Naming

When starting work on a ticket, once you've read its title and before the first commit:

- Rename the session to `#<number> <ticket title>`.
- If the branch name was auto-generated (`claude/...`) and hasn't been pushed, rename it with `git branch -m <number>-<short-slug>`.
    - Except in cloud sessions (`CLAUDE_CODE_REMOTE=true`): keep the assigned branch name, since only that branch may be pushed.

Once you've opened a PR, with or without a ticket, rename the session to `PR #<pr number> <PR title>`, and end it with `(#<ticket number>)` if there is a ticket. For example: `PR #51 Stop the browser tests from waiting for the real clock (#50)`.

### Running the app

Svenska Spel only has an open round part of the week, and `pnpm dev` shows whichever state is live. To work on a specific state, run `pnpm dev:round` or `pnpm dev:no-round`.
