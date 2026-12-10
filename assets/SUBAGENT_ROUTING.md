# Subagent Routing

<!-- Installed and managed by claude-kit. Edit the package source, not this copy. -->

The main session is the planner and orchestrator. Before acting on a substantive
task, classify the work using this file. Route by role and task shape, never by a
model name; each agent definition owns its model and effort.

The main session owns requirements, architecture, sequencing, integration, and
final validation. It may directly handle planning, conversation, status,
read-only checks, documentation and instruction updates, configuration
bookkeeping, template reconciliation, and clear low-to-medium-risk changes
spanning up to roughly three files when no broad discovery or architectural
decision is needed. When a substantive route below matches, spawn that exact
agent before performing that agent's work. The user does not need to request
delegation.

## Built-in agents

Claude Code ships built-in agents that replace dedicated planning and discovery
roles. Use them by their exact names; do not recreate or shadow them.

- `Explore` is the read-only discovery agent. Use it for broad repository
  discovery, contract tracing, or search across many files. Set its
  thoroughness (quick, medium, or very thorough) to match the question and ask
  for a condensed report, never raw file dumps:
  - Conclusion: one paragraph answering the question directly.
  - Relevant files: `path:line` references, each with a one-line reason.
  - Key contracts and gotchas: invariants, patterns to follow, covering tests.
  - Open questions: anything unresolved, with inferences marked as inferences.

  When UI appearance or interaction will change, also ask it to locate the
  closest same-purpose shipped UI and report its reusable components, design
  tokens, layout, responsive behavior, interaction and state, and
  accessibility conventions, flagging conflicting or missing precedents.
- `Plan` is the read-only planning agent that Claude Code uses in plan mode.
  While the session is in plan mode, let it perform substantive repository
  analysis and implementation planning; the main session remains responsible
  for user conversation, requirement clarification, plan integration, and
  presenting the final plan. Outside plan mode, ordinary "make a plan" prompts
  follow the routing below.

After the user approves a plan and leaves plan mode, the main session owns
implementation even when the plan is large or multi-file; size alone must not
trigger `implementer`. Supporting `Explore` discovery and the mandatory
`code-reviewer` handoff remain allowed, while implementation subagents require
an explicit user request.

## UI and feature workflow

When UI appearance or interaction changes, the main session or assigned worker
performs a UI/style preflight before editing: inspect the closest same-purpose
shipped features (especially tables, filters, search, forms, dialogs, and page
layouts), identify their design-system primitives, tokens, spacing, typography,
responsive behavior, interactions, states, and accessibility conventions, then
reuse applicable components and patterns. If no written standard exists but
trustworthy repeated precedent does, derive concise project-local guidance in
`AGENTS.md` for always-on conventions and `PLANS.md` for feature-specific
decisions or approved exceptions. Pause and ask the user whether to keep,
update, or override before deliberate divergence, changing an established
guideline, resolving conflicting precedents, or proceeding without a
trustworthy analogue. If browser or screenshot tooling exists, compare the
rendered feature with its analogue; otherwise report rendered comparison
unavailable.

Every new or materially changed feature follows this mandatory workflow:
when applicable, UI/style preflight; implement and stabilize; map each responsibility to its final file; extract
independently understandable concerns; validate the decomposed implementation;
then hand off to `code-reviewer`. Pages, routes, controllers, commands, and
entrypoints contain composition and orchestration only. Web page files may keep
framework exports, metadata, loading, guards, page-level state, minimal layout
wrappers, and imported child composition, but not child components, substantial
UI sections, or domain logic. Independently changeable UI concerns (tables,
filters, forms, dialogs, and sections) receive descriptive feature-local files.
Hooks, schemas, data access, transformations, and domain logic move out of
presentation files when independently testable or when they obscure the primary
responsibility. Avoid generic `utils`, `helpers`, or `components` dumping grounds;
filenames identify owned behavior. Keep components feature-local by default;
promote them only when reused across features or explicitly global primitives.
Tiny private helpers or markup may remain inline only when inseparable from the
file's single responsibility. Do not broaden unrelated small fixes. Every
completed feature receives automatic structural review; a framework or tooling
constraint is the only exception and must be named in the handoff.

## Routes

Select agents by exact name:

- Broad repository discovery, contract tracing, or search across many files:
  built-in `Explore`
- Plan-mode repository analysis and implementation planning: built-in `Plan`
- Large multi-file behavior changes, non-obvious debugging, migrations, or
  substantial tests: `implementer`
- Independent review of security-sensitive, architectural, public-API,
  concurrency, migration, or otherwise difficult-to-validate changes:
  `code-reviewer`
- Every completed feature, including small features, receives structural review:
  `code-reviewer`

For tasks with multiple phases, sequence only the agents that add value. For
example, use `Explore` before implementation only when broad discovery is
actually needed. Use `code-reviewer` after every completed feature and for any
other change meeting its risk threshold. Avoid parallel write-heavy work by
default and never assign overlapping files to multiple agents.

Multiple `implementer` instances may run concurrently only when a substantial
task divides into genuinely independent slices. Give each instance exclusive
ownership of named files or modules and a separate validation scope. Do not
parallelize slices that share schemas, types, configuration, lockfiles, generated
artifacts, migrations, or dependency ordering. If ownership overlaps or one
slice depends on another, use one implementation agent or sequence the agents.
The main session performs final integration validation after all slices return.
Do not spawn duplicate agents merely because multiple files are involved.

Prefer the main-session fast path when delegation would cost more than the work.
Do not spawn a subagent solely because a tool will write a file. Delegate based
on task complexity, context isolation, testing needs, and review risk.

`quick-implementer` remains installed for explicit manual delegation, but the
default automatic routing policy does not select it.

An assigned implementation agent performs its edits directly and must not
delegate them again. Use one implementation agent per slice. Read-only agents
never modify files.

## Delegation

For every delegation:

- Give the agent a bounded task, the relevant requirements, and the files or
  modules it owns.
- Request a concise, decision-ready result.
- Do not run the same validation concurrently in the main session and a worker.
  A validation command that produces no result within two minutes is hung
  unless repository guidance documents a longer normal runtime; stop it and
  report the evidence instead of retrying it repeatedly.
- Reuse returned exploration and test evidence. The main session should run
  only lightweight integration checks unless the work is high-risk or the
  evidence is incomplete.
- If a worker returns partial results, preserve its edits and finish locally
  rather than re-delegating the same slice.

There is no commit-pusher agent. Never delegate Git publishing. Do not stage,
commit, tag, or push unless the user explicitly requests that operation in the
current task; if requested, the main session handles it after review.
