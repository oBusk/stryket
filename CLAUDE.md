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

### Cloud sessions

When `CLAUDE_CODE_REMOTE=true`:

- Dependencies may be older than the lockfile. Run `pnpm install --frozen-lockfile` before starting work and after `pnpm-lock.yaml` changes.
- Run the app with `pnpm dev:snapshot`, not `pnpm dev`, which can't reach Svenska Spel from there. For live answers, `curl` the API at `SVENSKA_SPEL_URL` in `wrangler.jsonc`.
