# Claude-Kit Maintainer Guide

Instructions for developing and publishing the public `@iamdevlinph/claude-kit`
npm package. User-facing commands belong in `README.md`; do not put repository
administration or publishing credentials there.

## Visibility boundary

The GitHub repository and npm package are public. Everything listed by
`pnpm run pack:check` is publicly downloadable.

npm always includes the root `LICENSE`, `README.md`, `package.json`, and
executable named by `bin`, regardless of the `files` allowlist.
`MAINTAINERS.md`, source, tests, and repository instructions must remain outside
that allowlist.

The repository URL is visible in npm metadata because Trusted Publishing
requires `package.json#repository.url` to match the GitHub repository exactly.
npm may generate provenance attestations when the publishing workflow requests
them and GitHub supports them.

## Development setup

The repository uses Node.js 24 for maintainer tooling and tests while preserving
Node.js 20 compatibility for the published CLI. It pins pnpm `11.5.2`,
TypeScript `7.0.1-rc`, esbuild `0.28.1`, and Node.js 20 type definitions. The
generated, untracked `bin/` contains only the self-contained, unminified
`claude-kit.js` and `routing-hook.js` bundles. The root `TEMPLATE_AGENTS.md`
mirrors [Codex Kit's canonical source](https://github.com/iamdevlinph/codex-kit/blob/main/TEMPLATE_AGENTS.md).
Every build copies the local snapshot to `assets/TEMPLATE_AGENTS.md`.

```sh
corepack enable
pnpm install --frozen-lockfile
pnpm exec tsc --version
pnpm run typecheck
```

The compiler must report `7.0.1-rc`. Open the repository root in the editor so
it discovers `tsconfig.json`.

Repository-local Claude Code skills live under `.claude/skills/`:
`claude-kit-feature-workflow` for feature work and `claude-kit-release` for
release preparation. `AGENTS.md` routes to them.

## Repository setup

Use the public GitHub repository named `iamdevlinph/claude-kit`. Keep the npm
package name and GitHub namespace lowercase.

The repository and npm package use the MIT License. Keep the root `LICENSE`
and package metadata synchronized.

## Initial npm publication

The package must exist before npm can attach a Trusted Publisher. Publish the
initial version once from an authenticated device, before pushing the
repository to GitHub, so the first workflow run finds the version already on
npm:

```sh
npm login --auth-type=web
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm test
pnpm run pack:check
pnpm publish --access public --no-git-checks
```

Then configure Trusted Publishing (below) and push `main`. The release workflow
treats a version with no earlier `v*` tag as the initial release: it checks that
`RELEASE_NOTES.md` is non-empty, creates the matching tag, skips `npm publish`
because the version already exists, and creates the GitHub Release. If you push
before publishing, the first run fails at the publish job; rerun it after the
manual publish. Do not repeat the manual publish for later releases.

## Configure Trusted Publishing

Open the package on npmjs.com and configure **Settings → Trusted Publisher**:

| Field | Value |
| --- | --- |
| Provider | GitHub Actions |
| Organization or user | `iamdevlinph` |
| Repository | `claude-kit` |
| Workflow filename | `publish.yml` |
| Environment | Leave blank |
| Allowed action | `npm publish` |

Enter only `publish.yml`, not `.github/workflows/publish.yml`.

No publishing token or repository secret is required. Trusted Publishing uses
short-lived OIDC credentials. Do not add `NPM_TOKEN`, `NODE_AUTH_TOKEN`, or a
package PAT.

The workflow requires a GitHub-hosted runner, `id-token: write`, Node 22.14 or
newer, and npm 11.5.1 or newer. The current workflow uses Node 24 and npm 11.5.1.

## Publish a release

Prepare the version and latest-only release notes with the repository-local
`claude-kit-release` skill, then validate:

```sh
node .claude/skills/claude-kit-release/release.mjs bump patch # or minor/major
pnpm run typecheck
pnpm test
pnpm run pack:check
```

Inspect the dry-run contents. They should contain only:

- `assets/agents/*.md`
- `assets/skills/claude-kit-audit-agents/SKILL.md`
- `assets/skills/claude-kit-reconcile-agents/SKILL.md`
- `assets/NATIVE_DELEGATION.md`
- `assets/SUBAGENT_ROUTING.md`
- `assets/TEMPLATE_AGENTS.md`
- `bin/claude-kit.js`
- `bin/routing-hook.js`
- `LICENSE`
- `package.json`
- `README.md`

`MAINTAINERS.md`, `AGENTS.md`, `RELEASE_NOTES.md`, the repository-local skills
under `.claude/`, `src/`, tests, lockfiles, generated test output, credentials,
and local backups must not appear.

After reviewing the prepared version and notes, explicitly authorize and push
the release commit to `main`:

```sh
git add package.json RELEASE_NOTES.md
git commit -m "v<version>"
git push origin main
```

The workflow checks that the version is one SemVer increment from the previous
tag and latest-only `RELEASE_NOTES.md` is non-empty and changed. After all checks
pass, it creates the immutable matching tag, publishes npm, then creates or
updates the public GitHub Release from the complete notes file. A push whose
version tag belongs to an ancestor skips cleanly.

If a workflow fails because of external configuration and no source change is
needed, rerun the failed job. If the tag already targets the tested commit, the
workflow reuses it; if npm already contains the version, it continues with the
GitHub Release. A manual push of the matching `v*` tag remains the recovery path.
The workflow never moves an existing tag.

## Working across both kits

Treat a shared request as work in both repositories. Keep independent release
versions. Use sibling checkouts and read each repository's `AGENTS.md`.
Edit only Codex Kit's root `TEMPLATE_AGENTS.md`. From Claude Kit run

```sh
pnpm sync:shared ../codex-kit
pnpm check:shared ../codex-kit
```

The sync command updates Claude Kit's root and packaged copies together.
It stops on conflicting local edits. Without a path it reads Codex Kit's
public `main`. Both commands accept `--ref <commit-or-tag>` for a specific
revision. Only maintainer commands fetch the template. Package builds use
their checked-in snapshot and project commands use the packaged asset.

Build both kits and run `pnpm check:parity` in Codex Kit. Pass the path to the
Claude Kit checkout when it lives elsewhere. The check runs the built CLIs in
both orders on an isolated project fixture, verifies existing guidance and
separate reconciliation state, and exercises repeat sync. Semantic review
of project instructions still belongs to the reconciliation workflow.

For paired releases that change the template, publish Codex Kit first.
Check the public source with `pnpm check:shared` from Claude Kit before
pushing its release. The new Claude Kit release job compares both copies
with Codex Kit's main branch before building. Tagged retries use the
original snapshots.

## Promote a reusable guideline

Choose the narrowest scope:

| Change | Source of truth | Propagation |
| --- | --- | --- |
| Native delegation | `assets/NATIVE_DELEGATION.md` | Run `global install` in Native homes |
| Managed delegation | `assets/SUBAGENT_ROUTING.md` and `assets/agents/` | Run `global install` in Managed homes |
| Reusable project convention | Codex Kit's root `TEMPLATE_AGENTS.md` | Sync both copies, release both kits and reconcile projects |
| Project-specific command, integration, or exception | Project `AGENTS.md` | Keep it only in that project |

Do not put the complete project template in `~/.claude/CLAUDE.md` or the
routing rule. Keep personal guidance small.

When a project reveals a reusable guideline:

1. Add any immediately needed project-specific wording to that project's
   `AGENTS.md`.
2. Generalize the rule in Codex Kit's root `TEMPLATE_AGENTS.md`.
3. Sync Claude Kit and validate both packages as described above.
4. Release both packages when authorized.
5. Refresh the template in downstream projects after upgrading.
6. Run the printed prompt in Claude Code. Check the reported project locations
   and exclusions, including both feature review requirements. Record a pending
   update only after all applicable guidance is covered and validated.

Keep the full comparison in the reconciliation skill and surface it in both CLI
prompts. A change to the shared template makes previously applied projects
eligible for reconciliation after sync. Test an upgrade and an explicit rerun
with matching hashes. The latter must still check for missing instructions
without rewriting the application record. Keep `mark-applied` as bookkeeping.

A guideline is template-worthy only when it applies across future projects
regardless of their stack, file layout or delegation mode. Keep named roles
in the Managed policy.

## Update devices and downstream projects

`global install` manages the selected Claude home
(`CLAUDE_CONFIG_DIR` or `~/.claude`) and records each file's hash and ownership
in `.claude-kit-state.json` there, so `global uninstall` removes created files,
restores replaced files from backups, and preserves files the user modified. It
does not change the user's model or effort settings; users choose those with
`/model` and `/effort`.

The selected mode comes from `--mode`, then the saved choice. A home with
an existing pre-mode installation keeps Managed, while a fresh home uses
Native. Both share one personal rule at `rules/claude-kit-subagent-routing.md`.
Native installs concise guidance and the startup check. Managed also installs
three agents and routing hooks. Switching preserves local agents, validates
home ownership and protects edited rules. In Managed the hook adds a one-line
`UserPromptSubmit` reminder to classify each task with that policy, and a
`SubagentStart` brief telling delegated workers to stay in scope and not
delegate further. The `SessionStart` startup/resume handler emits only a
user-facing reminder for confirmed recommended-tool issues.
The local configuration inventory lives in `src/global/tool-inventory.ts`;
`src/global/recommended-tools.ts` shares diagnostics and formatting between
the hook, global list and global doctor. Never launch tools or run installers
from the checks. Hooks are written to `settings.json` in exec form
(`command: <runtime>`, `args: [<script>]`) so paths need no shell quoting.
Reinstalling replaces claude-kit's handlers rather than duplicating them, and
uninstall removes only those handlers.

Managed routing maps task shapes to exact agents. Discovery goes to the built-in
`Explore` agent and plan-mode research to the built-in `Plan` agent; claude-kit
does not ship or shadow those. `implementer` (opus, high) handles large changes,
`code-reviewer` (opus, high, no edit tools) reviews every completed feature and
high-risk change, and `quick-implementer` (haiku, medium) is manual only.
Implementation agents cannot spawn further subagents. Keep the routing generic
and role-based rather than naming models in the policy; agent frontmatter owns
model and effort.

Successful `project init` and `project sync` calls atomically register the
canonical project path under `<claude home>/claude-kit/projects/`. `global
projects` reads those records and applies the same offline status evaluation as
`project status`. `project register` performs the same canonical, idempotent
registration for an existing directory without reading or modifying project
state or checking npm. `global projects remove` requires a TTY and deletes only
explicitly selected registry records. Installer state does not own the
registry, so global install and uninstall preserve it.

On POSIX, `src/global/shared/` stages the CLI, bundled assets and a private
Node executable outside nvm. Each kit has a separate active release. Both use
the same runtime. Keep the launcher and hooks independent of the active
project's Node. Use the package running `global install` as the source and
verify it before activation. Never run npm lifecycle scripts for migration.
Preserve unrecognized commands and back up verified nvm packages only after
approval. A configuration uninstall leaves the shared CLI available.

Resolve the template once per listing. Read project files live. A newer
installed release takes precedence over an older CLI's bundled template.
Status checks must never write to the registry or update another project.

When testing installation, isolate `HOME`, `CLAUDE_CONFIG_DIR`, `NVM_DIR` and
`ZDOTDIR`. Exercise a fresh install, a migration with mismatched npm globals,
a repeated install and an upgrade. Switch nvm versions and compare full
`global projects` output. Check hooks with an empty PATH and verify that a
failed upgrade preserves the working command.

Refresh global assets once per device when agent, routing, or skill files
change:

```sh
pnpm dlx @iamdevlinph/claude-kit@latest global install
```

Refresh each project's template reference:

```sh
pnpm dlx @iamdevlinph/claude-kit@latest project sync --cwd /path/to/project
```

`project sync` updates only `TEMPLATE_AGENTS.md`, project state, and, when it is
missing, a minimal `AGENTS.md` scaffold. It never edits `AGENTS.md`, `PLANS.md`,
`CLAUDE.md`, or `.claude/skills`. It warns when a `CLAUDE.md`,
`.claude/CLAUDE.md`, or `CLAUDE.local.md` at the root or in an ancestor
shadows the project file under default settings. Check direct imports relative
to the owning file. Use `@../AGENTS.md` in `.claude/CLAUDE.md` and
`@AGENTS.md` in a root `CLAUDE.md`. Its printed prompt starts with the
`/claude-kit-reconcile-agents` slash command so pasting it runs the skill.
Before either `project init` or `project sync` writes, it must verify the
installed package against the latest npm metadata. Stale builds, registry
failures, and malformed metadata fail closed. The CLI never auto-installs or
executes downloaded code.

`project audit` is separate from synchronization: the CLI validates only the
target directory, then prints a marked prompt starting with
`/claude-kit-audit-agents`. That skill sets `disable-model-invocation: true`, so
Claude only runs it when asked. It must leave template reconciliation state
untouched.

## Verification

```sh
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm test
pnpm run pack:check
```

For behavioral checks of the routing and skills, install into a throwaway
Claude home (`claude-kit global install --claude-home /tmp/claude-home`) and
start Claude Code with `CLAUDE_CONFIG_DIR=/tmp/claude-home`, then confirm with
`/agents`, `/hooks`, and `/memory` that the agents, hooks, and routing rule
loaded.

## References

- [Publishing scoped public npm packages](https://docs.npmjs.com/creating-and-publishing-scoped-public-packages/)
- [npm Trusted Publishing](https://docs.npmjs.com/trusted-publishers/)
- [npm package file inclusion](https://docs.npmjs.com/files/package.json/)
