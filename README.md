# `@iamdevlinph/claude-kit`

Portable Claude Code subagents, automatic task routing, and reusable project guidance.

- Routes work automatically while keeping small tasks with the main session.
- Includes three managed subagents for implementation, review, and quick edits,
  and routes discovery and planning to Claude Code's built-in `Explore` and
  `Plan` agents.
- Provides a stack-neutral `AGENTS.md` starting point that Claude Code and other
  coding agents can share.
- Reconciles template updates semantically instead of replacing project guidance.
- Preserves user-owned configuration and modified managed files.
- Runs as a dependency-free Node.js CLI.

## Quick start

1. Install the CLI and global Claude Code assets:

   ```sh
   pnpm add --global @iamdevlinph/claude-kit@latest
   claude-kit global install
   ```

2. Initialize a project from its root:

   ```sh
   claude-kit project init
   ```

Start a new Claude Code session after global installation so it loads the
agents, routing rule, hooks, and skills.

`npm install --global @iamdevlinph/claude-kit@latest` is also supported. For
one-off use, prefix commands with `pnpm dlx @iamdevlinph/claude-kit@latest`.

## Included subagents

| Subagent | Routing | Model and effort | Purpose |
| --- | --- | --- | --- |
| `Explore` (built-in) | Automatic | Claude Code default | Broad read-only discovery and contract tracing |
| `Plan` (built-in) | Automatic in plan mode | Claude Code default | Read-only repository analysis and implementation planning |
| `implementer` | Automatic | `opus`, high | Large changes, debugging, migrations, and substantial tests |
| `code-reviewer` | Automatic | `opus`, high | Feature structure and high-risk review (read-only) |
| `quick-implementer` | Manual | `haiku`, medium | Small mechanical changes in one or two files |

The main session stays visible and owns conversation, requirement
clarification, plan integration, implementation, and validation. In plan mode,
Claude Code's built-in `Plan` agent performs read-only research and the main
session presents the plan. After you approve the plan, the main session
implements it directly; supporting discovery and the required review may still
be delegated. Outside plan mode, the installed routing rule routes work by task
shape.

Model names are Claude Code aliases, so they follow the latest model in each
family. Choose the main session's model and effort yourself with `/model` and
`/effort`. To force one model onto every subagent, set
`CLAUDE_CODE_SUBAGENT_MODEL` (with `CLAUDE_CODE_SUBAGENT_MODEL_FORCE=1`).

## Project guidance included

The canonical [project guidance template](TEMPLATE_AGENTS.md) provides reusable
defaults for coding agents across these themes:

- instruction scope, local adaptation, and specialized project skills;
- minimal changes that follow the repository's existing architecture and conventions;
- repository discovery plus consistent, accessible user-facing design;
- semantic structure, readable naming, purposeful comments, and named domain constants;
- focused testing, conservative dependency management, and meaningful validation;
- durable planning, repository safety, and concise completion reporting.

`project init` installs the template as a reference, not as a replacement for
existing active guidance. During reconciliation, Claude merges only applicable
rules into a concise `AGENTS.md` router, preserves local organization and
adaptations, and routes conditional knowledge through selectively read
references. Repeatable procedures may use narrowly triggered project skills
under `.claude/skills`. When durable product context warrants it, `PLANS.md`
becomes a concise index of global decisions and feature status, with
substantial feature detail kept in selectively loaded feature plans.

### `AGENTS.md` and `CLAUDE.md`

claude-kit keeps `AGENTS.md` as the single shared instruction file, so a project
can also be set up with codex-kit or other coding agents. Claude Code reads
`AGENTS.md` only when the project has no `CLAUDE.md`, `.claude/CLAUDE.md`, or
`CLAUDE.local.md`. If one exists, it must import the shared file with an
`@AGENTS.md` line. `project init`, `project sync`, and `project status` warn
when a `CLAUDE.md` would hide `AGENTS.md`, and the reconciliation skill adds the
import. On Claude Code versions or providers that can't read `AGENTS.md`
directly, a one-line `CLAUDE.md` containing `@AGENTS.md` makes it load.

Both `project init` and `project sync` contact the public npm registry before
writing project files. If the installed CLI is stale, or npm is unreachable or
returns invalid metadata, the command fails without changing the project. Rerun
with `pnpm dlx @iamdevlinph/claude-kit@latest` after the registry is available;
stale builds print the exact command.

## Commands

| Action | Command |
| --- | --- |
| Show help | `claude-kit -h` or `claude-kit --help` |
| Print version | `claude-kit -v` or `claude-kit --version` |
| Install or update global assets | `claude-kit global install` |
| Inspect global setup | `claude-kit global list` |
| Diagnose recommended tools | `claude-kit global doctor` |
| Show registered project statuses | `claude-kit global projects` |
| Register an existing project | `claude-kit project register` |
| Remove registered projects | `claude-kit global projects remove` |
| Remove package-managed global files | `claude-kit global uninstall` |
| Initialize project guidance | `claude-kit project init` |
| Refresh the project template | `claude-kit project sync` |
| Print an explicit instruction-audit prompt | `claude-kit project audit` |
| Check reconciliation status | `claude-kit project status` |
| Record completed reconciliation | `claude-kit project mark-applied` |
| Check for a package update | `claude-kit version check` |

Use `claude-kit --help` for exhaustive command details.

## Device setup

`global install` copies these into `${CLAUDE_CONFIG_DIR:-~/.claude}`:

- the three agents to `agents/`;
- the routing policy as the personal rule
  `rules/claude-kit-subagent-routing.md`, which Claude Code loads in every
  project;
- the `claude-kit-reconcile-agents` and explicit-only `claude-kit-audit-agents`
  skills to `skills/`;
- a small hook script to `claude-kit/routing-hook.js`.

It adds only claude-kit's `SessionStart`, `UserPromptSubmit`, and `SubagentStart` handlers to
`settings.json`, preserving unrelated settings and hooks. The prompt hook adds a
one-line reminder to classify each task with the routing policy; the subagent
hook briefs delegated workers to stay in scope and not delegate further.
Before changing `settings.json`, claude-kit creates a timestamped backup.

Use `claude-kit global list` to inspect the routing rule, hooks, both skills, and
installed agents. Use `claude-kit global uninstall` to remove package-managed
files and hooks; files you modified are preserved, and files claude-kit replaced
are restored from their backups.

### Recommended tools

The startup/resume hook checks for [CodeGraph](https://github.com/colbymchenry/codegraph)
and [Ponytail](https://github.com/DietrichGebert/ponytail). Confirmed missing,
disabled or unindexed tools produce a non-blocking user-facing reminder;
healthy configurations stay silent. The hook adds no model context and never
installs, enables, indexes, updates or removes either tool.

```sh
claude-kit global doctor
claude-kit global doctor --cwd /path/to/project --claude-home /path/to/.claude
```

Doctor and global list inspect local user and project configuration, plugin
installation records, CodeGraph on PATH or in a project-local bin directory,
and the presence of a nonempty project index. They do not launch MCP servers,
contact marketplaces, or verify runtime connectivity, index integrity, plugin
mode, trust, managed policies, or session-only flags. Use `/mcp` and `/plugin`
to confirm loaded integrations. Unreadable configuration is reported as
unknown, not missing. Notification timing depends on the Claude Code client.

Use `claude-kit global projects` to see the offline reconciliation status for
every project registered in that Claude home. Successful `project init` and
`project sync` commands register the project's canonical path; `project
register` adds an existing directory without reading or changing its files.
Stale paths remain listed as unavailable. Use `global projects remove` in an
interactive terminal to select registry records to remove; this never deletes
project files. Global install or uninstall does not remove records.

## Project workflow

Run `claude-kit project init` after the project has enough code, dependencies,
configuration, and scripts for Claude to derive reliable guidance. It creates:

- `AGENTS.md` only when missing; existing guidance is preserved;
- `TEMPLATE_AGENTS.md` as the local template reference;
- `.claude-kit-state.json` for reconciliation bookkeeping.

The CLI never edits `CLAUDE.md`. During semantic reconciliation, Claude may
create or maintain `PLANS.md` when repository evidence supports real durable
decisions, roadmap/status, or resume-worthy completed milestones. Existing
`PLANS.md` content is preserved and semantically merged; speculative history is
never invented or backfilled.

Initialization includes the first template sync. When the CLI prints an
initialization or reconciliation prompt, copy the complete marked block into a
Claude Code session opened at the project root. Each prompt starts with the
skill's slash command, so pasting it runs the skill.

After upgrading the package, refresh the global installation to receive the
latest agents, routing, and skills, then refresh the project reference
template:

```sh
pnpm dlx @iamdevlinph/claude-kit@latest global install
claude-kit project sync
```

`project sync` never edits `AGENTS.md`, `PLANS.md`, `CLAUDE.md`, or project
skills. It stages the packaged template and prints a short prompt invoking the
reconciliation skill; Claude performs the semantic restructuring. If
`TEMPLATE_AGENTS.md` was modified locally, sync overwrites it with the packaged
template. Keep always-on local rules in `AGENTS.md` and durable product context
in `PLANS.md`; recover overwritten template edits through Git history when
needed.

After reconciliation and validation, Claude runs:

```sh
claude-kit project mark-applied
```

`mark-applied` only updates `.claude-kit-state.json`; it does not validate or
modify `AGENTS.md`. Use `claude-kit project status` to check whether the current
template still needs reconciliation and whether Claude Code loads `AGENTS.md`.

Run `claude-kit project audit` whenever you want a standalone review of project
instructions, skill/workflow validation scope, and clearly redundant or
speculative tests (monthly or biweekly is a reasonable optional cadence). The
CLI itself only validates the target directory and prints a marked prompt
invoking the explicit-only `/claude-kit-audit-agents` skill; it does not contact
npm, require project initialization, inspect or modify state, register the
project, or write files. Claude may edit project guidance when you run that
prompt.

## Options

- `--claude-home PATH` selects a Claude Code home for global commands instead of
  `CLAUDE_CONFIG_DIR` or `~/.claude`.
- `--cwd PATH` selects a project directory for project commands instead of the
  current directory.
- `--force` lets `global install` replace modified files it manages. Use it only
  when you intend to discard those local changes.

Examples:

```sh
claude-kit global install --claude-home /path/to/.claude
claude-kit project register --cwd /path/to/project
claude-kit project sync --cwd /path/to/project
claude-kit project audit --cwd /path/to/project
```

## Requirements

- Node.js 20 or newer on `PATH` (the hooks run `node`)
- Claude Code with custom subagent, hook, skill, and personal-rule support;
  reading `AGENTS.md` directly needs Claude Code v2.1.277 or later

The published package contains no credentials or runtime dependencies. Version
checks and project initialization/synchronization contact the public npm
registry; project operations fail closed before writing when that check cannot
verify the latest release. The CLI never auto-installs or executes downloaded
code.

## Security and license

See [SECURITY.md](SECURITY.md) for supported versions and private vulnerability
reporting. This repository and package use the [ISC License](LICENSE).

## References

- [Claude Code subagents](https://code.claude.com/docs/en/sub-agents)
- [Claude Code memory, `AGENTS.md`, and rules](https://code.claude.com/docs/en/memory)
- [Claude Code hooks](https://code.claude.com/docs/en/hooks)
- [Claude Code skills](https://code.claude.com/docs/en/skills)
- [Claude Code model configuration](https://code.claude.com/docs/en/model-config)
