---
name: claude-kit-reconcile-agents
description: Reconcile the full TEMPLATE_AGENTS.md with project guidance, optimize context routing, and preserve local adaptations and template state contracts. Use after claude-kit project init or sync, when reconciliation is required, or for an explicit recheck even when up to date.
---

# Reconcile and optimize claude-kit guidance

## Procedure

1. Inspect `AGENTS.md`, any existing `PLANS.md`, `TEMPLATE_AGENTS.md`,
   `.claude-kit-state.json`, existing project skills, referenced guidance, and
   `claude-kit project status`. Record the initial status and Git state before
   editing. Preserve unrelated dirty or untracked content, and keep recoverable
   originals for files that may change. Before loading detailed guidance,
   classify the work and read only the applicable project skills and references.
2. Inventory the instruction files Claude Code loads for this project:
   `AGENTS.md` and `.claude/AGENTS.md`, any `CLAUDE.md`, `.claude/CLAUDE.md`,
   or `CLAUDE.local.md` in the project or its parent directories,
   `.claude/rules/` files (noting which set a `paths` field), representative
   nested instruction chains, `PLANS.md`, referenced Markdown, and skill-owned
   references. Record current ownership, routes, and UTF-8 byte counts for root
   instructions, the planning index, representative instruction chains, and
   selected task guidance. Report tokens only when a tokenizer already exists;
   do not add one. Treat 2–6 KiB for root instructions and 1–4 KiB for the
   planning index as diagnostic goals, never destructive limits.
3. Confirm that `AGENTS.md` actually loads. By default Claude Code reads
   `AGENTS.md` only when no `CLAUDE.md`, `.claude/CLAUDE.md`, or
   `CLAUDE.local.md` exists in the project or above it. Check the effective
   project instructions setting and imports first. For a missing import, use
   an `@AGENTS.md` line in a root `CLAUDE.md` or `@../AGENTS.md` in
   `.claude/CLAUDE.md`. Paths resolve from the importing file. Preserve other
   content and report the change. When only a parent or personal file blocks
   loading, ask before adding a root `CLAUDE.md` that imports `@AGENTS.md`.
   Leave personal and parent files alone. When
   `CLAUDE.md` holds substantial shared guidance and `AGENTS.md` is a fresh
   scaffold, merge that guidance into `AGENTS.md`, leave only Claude-specific
   rules beside the import in `CLAUDE.md`, and report the move.
4. Classify individual existing and incoming rules as universal guidance,
   critical safeguards, conditional domain guidance, repeatable procedures,
   global product decisions, feature requirements or state, demonstrably
   disposable material, or ambiguity. Preserve established conventions and
   logical organization while allowing safe partitioning that materially
   improves selective loading. Never replace `AGENTS.md` or `PLANS.md` wholesale
   or append the complete template.
   On every run, including initialization and explicit reruns when status is
   `up to date`, inventory every rule in the full staged template by section
   and bullet or line. Track separate obligations within a rule. A matching
   hash only records prior application. Never limit the check to a diff.
   Keep this checklist in the session, outside project files.
5. Apply changes in this order: remove only proven semantic duplication;
   consolidate authoritative ownership; merge applicable template guidance;
   extract coherent independently relevant content; add precise routing; then
   shorten indexes only where preservation and discoverability remain clear.
   Preserve stronger applicable local requirements and report conflicts.
   Add missing requirements and complete partial matches. Check meaning,
   scope, triggers, and exceptions in active shared project instructions.
   Personal or global guidance, code patterns, tests, and the staged template
   alone cannot establish coverage. Keep equivalent local wording once.
   Ensure `AGENTS.md` requires review of every completed feature for structure,
   correctness, maintainability, and project conventions, plus independent
   review for high-risk changes. Preserve both obligations when removing named
   roles. Passing checks and efficiency reviews do not satisfy feature review.
   Merge the brief post-task efficiency review into the existing completion
   or verification rules once. Preserve quality gates and limits on reporting
   usage. Remove obsolete template-imposed named roles or mode settings while
   preserving deliberate project exceptions. Keep the active delegation policy
   global. Preserve other tools' skill routes and bookkeeping.
6. Keep repository identity, universal requirements, critical authorization and
   safety restrictions, and concise routing in `AGENTS.md`. A concise safeguard
   may reinforce a detailed conditional workflow, but detailed database,
   deployment, security, or destructive-operation procedures may be routed when
   they are not universally needed.
7. Preserve an existing `PLANS.md`. Create it only when repository evidence
   contains real durable product context. Keep product purpose, priorities,
   cross-feature decisions, feature status and indexing, and major milestones
   there. Move substantial feature-specific requirements, decisions, deferrals,
   and work state to an existing or justified feature plan; never invent or
   backfill history.
8. Put conditional domain knowledge in existing or focused documentation. Use a
   project skill under `.claude/skills/<skill-name>/SKILL.md` only for a
   concrete repeatable procedure. Prefer existing documentation and plan
   directories; do not impose fixed paths, create speculative skills, split by
   size alone, or move content into nested `AGENTS.md` files merely to reduce
   root size. Preserve negations, exceptions, decisions, deferrals, and
   incomplete or completed state. If project skills exist under `.agents/skills`
   for another tool, leave them in place and report that Claude Code does not
   load them; do not duplicate them without the user's agreement.
9. Give every substantial extraction a shallow route with a trigger, exact
   relative path, instruction to read it before the work, unrelated-work
   exclusion, and any cross-domain or feature-dependency condition. Each
   `SKILL.md` must state exactly when to read each owned reference. Missing or
   conflicting references are findings; do not fabricate or silently choose.
10. Check representative routing: test-only work excludes styling guidance;
    styling-only work excludes unrelated testing detail; data-only changes do
    not trigger styling; visual regression may require both; unrelated tooling
    loads neither; product work selects the root plan index, affected feature
    plans, global decisions, and required dependencies; release or deployment
    guidance loads only when requested or required; mixed-domain requests may
    select multiple owners. Revisit classification when code discovery expands
    scope. Information already read in the current conversation need not be
    removed from its history.
11. Review relevant tests, scripts, workflows, skill triggers, and validation
    commands. Classify incoming and existing testing guidance by whether it
    exercises observable production behavior through the narrowest real
    executable boundary. Never promote source inspection, implementation-text
    matching, or test-local copies of production decision logic as functional
    verification. Preserve focused source-text assertions when text is itself
    the observable contract, including generated artifacts, CLI or prompt
    output, protocols, externally consumed configuration, migration SQL, and
    required templates or instructions. Introduce only the smallest justified
    test seam, preserve regression and plausible security, trust-boundary, or
    data-loss coverage, and report cases that cannot be improved without
    disproportionate, risky, or ambiguous restructuring. Repair tests only when
    they are directly relevant to changed guidance or required validation;
    otherwise report low-value source-inspection or duplicated-logic tests as
    audit candidates rather than broadening reconciliation into unrelated test
    rewrites. Remove tests only when demonstrably duplicate, obsolete, or
    speculative.
12. Recheck the final instructions against the full checklist. For each rule
    record covered, added, or adapted with the project file and section or line.
    Verify that conditional guidance is reachable when needed. Explain each
    adaptation. Skip only for documented inapplicability or an explicit local
    exception, with the reason and evidence. Mark anything else unresolved.
    Missing entries, partial coverage, unreachable rules, or unresolved
    applicability block completion and `mark-applied`. If status was already
    `up to date`, still repair gaps and report any that remain. Do not rewrite
    the prior application record on these reruns.
    Validate reference integrity, preserved semantic ownership, always-on
    safeguards, representative routing, project skills, and expected second-run
    idempotence. Validate every created or modified project skill with an
    available skill validator. A no-op requires the same complete check.
    If validation fails, restore only reconciliation-attributable edits where
    safely possible, preserve pre-existing work, report partial state, and do
    not mark applied.
13. Report coverage totals and the location of both feature review obligations.
    Give concise results with evidence for changes, adaptations, skips, and
    unresolved rules. Group unchanged rules by owner and section.
    Report before/after bytes; files created, modified, or preserved; where
    extracted content moved; routes and checks performed; justified large root
    sections; unresolved ambiguities or missing checks; and preservation,
    reference-integrity, and idempotence results. State whether `PLANS.md` was
    preserved, created, or updated, whether `CLAUDE.md` imports `AGENTS.md`, and
    whether template state was marked applied.

Never run `claude-kit project sync` on the user's behalf or recommend it for an
unreleased local template edit. The user should sync only after installing a
released claude-kit version containing the template. Run
`claude-kit project mark-applied` only after a user-run `project init` or
eligible `project sync`, when the initial status was `reconciliation required`,
and after reconciliation, optimization, and validation succeed. Preserved
ambiguity blocks marking only when it prevents determining applicable template
guidance or validating retention. Otherwise report it without rewriting it.

Do not add, recreate, or depend on managed markers in project instructions.
Summarize added, updated, skipped, adapted, and relocated guidance, and identify
reusable changes for the canonical source named in the shared template with
their target section and exact generalized wording.
