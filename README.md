# `@iamdevlinph/claude-kit`

Choose how Claude Code delegates work and share project guidance with
Codex Kit. The CLI runs on Node.js without runtime dependencies.

> **Using nvm?** The [shared installation](#using-nvm) works across Node versions.
> Use the same quick start command for new installs and future upgrades.
>
> **Upgrading from before v0.3.1?** After installation, run `claude-kit project sync` in each existing project
> and follow the printed prompt, including projects previously marked
> `up to date`. The refreshed template triggers a one-time recheck.

## Quick start

1. On macOS or Linux, run this with Node.js 20 or newer, approve the suggested
   shell changes, then open a new terminal.

   ```sh
   pnpm dlx @iamdevlinph/claude-kit@latest global install
   ```

2. Initialize a project from its root:

   ```sh
   claude-kit project init
   ```

Start a new Claude Code session after global installation.

With npm, use `npx @iamdevlinph/claude-kit@latest global install`.
On native Windows, keep using `npm install --global @iamdevlinph/claude-kit@latest`
followed by `claude-kit global install`.

## Delegation modes

| Setting | Native | Managed |
| --- | --- | --- |
| Default | Fresh installs | Upgrades from v0.2 and earlier |
| Delegation | Claude Code chooses when and how to delegate | Kit rules assign named roles |
| Independent review | High-risk changes | Every feature and high-risk changes |
| Kit agents | None | Three, plus built-in Explore and Plan for discovery and planning |
| Kit hooks | SessionStart | SessionStart, UserPromptSubmit and SubagentStart |

```sh
claude-kit global install --mode native
claude-kit global install --mode managed
claude-kit global list
```

Choose one install command and restart Claude Code. Each Claude home remembers
the selection. Both modes leave your main model and effort settings alone.
Native removes unchanged Kit agents and restores files they replaced.
User-created and locally modified agents remain available. If you edited the
Kit routing rule, move custom instructions to a separate personal rule before
switching modes.

### Managed subagents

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

## Shared project guidance

Codex Kit owns the [canonical template](https://github.com/iamdevlinph/codex-kit/blob/main/TEMPLATE_AGENTS.md).
Both packages bundle the same snapshot. A project can use different modes
in the two tools and keep one `AGENTS.md`. Each kit tracks reconciliation
separately. Update both CLIs before syncing a shared project, then reconcile
each kit's prompt once. Later mode switches only change your global setup.

The shared guidance asks for a brief review after substantial work. Reuse
valid checks, keep required verification, and retain durable lessons in the
relevant instructions. Report useful findings or requested metrics only
when task-level evidence supports them. The kits collect no usage telemetry.

### What the template covers

The [bundled project guidance](TEMPLATE_AGENTS.md) provides reusable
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

With Claude Code's default instruction settings, a `CLAUDE.md`,
`.claude/CLAUDE.md`, or `CLAUDE.local.md` in the project or an ancestor
can hide the shared project instructions. Add `@AGENTS.md` to the root
`CLAUDE.md` or `@../AGENTS.md` to `.claude/CLAUDE.md`. Paths resolve from
the importing file.

`project init`, `project sync`, and `project status` check direct, standalone
imports and warn about likely conflicts. The diagnostic assumes default
settings. Verify custom loading settings and indirect imports with
`/memory` in Claude Code. The CLI leaves your Claude instruction files alone.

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
| Install or upgrade the CLI and global assets | `pnpm dlx @iamdevlinph/claude-kit@latest global install` |
| Switch delegation mode | `claude-kit global install --mode native` or `--mode managed` |
| Inspect global setup | `claude-kit global list` |
| Check the active mode, hooks and recommended tools | `claude-kit global doctor` |
| Show registered project statuses | `claude-kit global projects` |
| Register an existing project | `claude-kit project register` |
| Remove registered projects | `claude-kit global projects remove` |
| Remove package-managed global files | `claude-kit global uninstall` |
| Initialize project guidance | `claude-kit project init` |
| Refresh the project template | `claude-kit project sync` |
| Print an explicit instruction-audit prompt | `claude-kit project audit` |
| Check reconciliation status | `claude-kit project status` |
| Record completed reconciliation | `claude-kit project mark-applied` |
| Check for package and global setup updates | `claude-kit version check` |

Use `claude-kit --help` for exhaustive command details.

## Device setup

`global install` copies these into `${CLAUDE_CONFIG_DIR:-~/.claude}`:

- the three agents to `agents/` in Managed mode only;
- the selected delegation policy as the personal rule
  `rules/claude-kit-subagent-routing.md`, which Claude Code loads in every
  project;
- the `claude-kit-reconcile-agents` and explicit-only `claude-kit-audit-agents`
  skills to `skills/`;
- a small hook script to `claude-kit/routing-hook.js`.

Both modes register a startup check. Managed also registers a prompt reminder
and a subagent briefing. Unrelated settings and hooks stay in place.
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

### Using nvm

Run the quick start command once per kit. It installs the CLI under
`~/.local/share/iamdevlinph/kits` and uses one private copy of Node for both
kits and their hooks. Projects keep their own Node versions, including
older versions. Removing the original nvm version leaves the CLI usable.

On first setup, review the listed changes. With approval, the installer
backs up and updates Bash or zsh startup files and moves recognized npm
copies from your nvm versions into backup directories under the shared
folder. It leaves linked checkouts, custom commands and other package
managers alone. If you decline or run without a terminal, follow the printed
PATH instructions after your nvm setup. No shell or npm files change in
that case.

In a new terminal, `command -v claude-kit` should end in
`/.local/share/iamdevlinph/kits/bin/claude-kit`. If an alias, custom wrapper
or an older installation takes precedence, check `type -a claude-kit`.
The installer never changes npm's prefix or a project's `.nvmrc`.

For each upgrade, run `pnpm dlx @iamdevlinph/claude-kit@latest global install`
again from one supported Node version. The installer checks the new CLI
before switching, retains the previous files and refuses downgrades.
Running `claude-kit global install` directly reapplies the installed version.
Reinstalling with a newer Node also refreshes the private runtime.

`global projects` and `project status` work offline. Migration preserves
registrations, pending reconciliations and local edits. A project only
needs a template sync if the template changed. A different `CLAUDE_CONFIG_DIR`
or `--claude-home` selects a separate registry. `global uninstall` removes the
selected home's setup and leaves the shared CLI, runtime and registry
available for other homes and project commands.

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

When `global projects` reports a template update, review any local edits
before refreshing that project's reference.

```sh
claude-kit project sync
```

`project sync` never edits `AGENTS.md`, `PLANS.md`, `CLAUDE.md`, or project
skills. It stages the packaged template and prints a short prompt invoking the
reconciliation skill; Claude performs the semantic restructuring. If
`TEMPLATE_AGENTS.md` was modified locally, sync overwrites it with the packaged
template. Keep always-on local rules in `AGENTS.md` and durable product context
in `PLANS.md`; recover overwritten template edits through Git history when
needed.

Each time you run the prompt, Claude checks the full template against active
project instructions. It fills gaps, keeps equivalent or stronger local rules,
and reports where each rule applies or why it was skipped. The report identifies
where `AGENTS.md` requires review of every completed feature and independent
review for high-risk changes. Personal rules, passing tests, and existing code
patterns alone cannot establish coverage.

To check for missed rules later, run `/claude-kit-reconcile-agents` in
Claude Code at the project root. An `up to date` status means the template hashes
match. An explicit recheck still repairs gaps and leaves the application record
unchanged.

When the initial status was `reconciliation required`, Claude records completion
only after all rules are accounted for and validation passes.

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

- `--mode native` or `--mode managed` selects and saves the delegation mode
  for `global install`.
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

- Node.js 20 or newer for installation and upgrades
- Claude Code with custom subagent, hook, skill, and personal-rule support;
  reading `AGENTS.md` directly needs Claude Code v2.1.277 or later

The published package contains no credentials or runtime dependencies. Version
checks and project initialization/synchronization contact the public npm
registry; project operations fail closed before writing when that check cannot
verify the latest release. The CLI never auto-installs or executes downloaded
code.

## Security and license

See [SECURITY.md](SECURITY.md) for supported versions and private vulnerability
reporting. This repository and package use the [MIT License](LICENSE).

## References

- [Claude Code subagents](https://code.claude.com/docs/en/sub-agents)
- [Claude Code memory, `AGENTS.md`, and rules](https://code.claude.com/docs/en/memory)
- [Claude Code hooks](https://code.claude.com/docs/en/hooks)
- [Claude Code skills](https://code.claude.com/docs/en/skills)
- [Claude Code model configuration](https://code.claude.com/docs/en/model-config)
