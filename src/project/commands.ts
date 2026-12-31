import { existsSync, realpathSync, statSync } from "node:fs";
import { join } from "node:path";
import type { Options } from "../cli/options.js";
import { isRecord, read, readText, sha256, write } from "../files.js";
import {
	AUDIT_SKILL,
	PACKAGE,
	RECONCILE_SKILL,
	TEMPLATE_FILE,
} from "../package.js";
import { compareVersions, getLatestVersion } from "../version.js";
import { instructionLoading } from "./instruction-loading.js";
import { registerProject } from "./registry.js";
import {
	isTemplateHash,
	sharedTemplate,
	type TemplateReference,
	templateUpdateAvailable,
} from "./template-reference.js";

interface ProjectState {
	version: number;
	template: {
		availableHash?: string;
		availableVersion?: string;
		appliedHash?: string;
		appliedAt?: string;
	};
}
const STATE_FILE = ".claude-kit-state.json";
const PROJECT_SCAFFOLD =
	"# Project-Specific Instructions\n\n<!-- Add repository-specific commands, architecture, and exceptions here. -->\n";

function loadProjectState(cwd: string): ProjectState {
	const file = join(cwd, STATE_FILE);
	if (!existsSync(file)) return { version: 1, template: {} };
	try {
		const state: unknown = JSON.parse(readText(file));
		return isRecord(state) && isRecord(state.template)
			? (state as unknown as ProjectState)
			: { version: 1, template: {} };
	} catch {
		throw new Error(`${file} is not valid JSON; move it aside before syncing.`);
	}
}
const saveProjectState = (cwd: string, state: ProjectState) =>
	write(join(cwd, STATE_FILE), `${JSON.stringify(state, null, 2)}\n`);
const requireDirectory = (cwd: string) => {
	if (!existsSync(cwd) || !statSync(cwd).isDirectory())
		throw new Error(`Not a directory: ${cwd}`);
};

const RULE_COVERAGE_PROMPT = `Check every template rule against active project instructions even when status
is "up to date". Add missing requirements. Ensure AGENTS.md requires review of
every completed feature and independent review for high-risk changes. Personal
rules and code patterns alone cannot establish coverage. Cite project locations
and explain skips. Do not mark applied while any rule is unresolved.`;

function initializationPrompt(): string {
	return `Project guidance needs initialization. Copy everything between the markers into a Claude Code session opened at the project root.

===== BEGIN CLAUDE CODE INITIALIZATION PROMPT =====
/${RECONCILE_SKILL} Initialize this repository's instruction architecture from
TEMPLATE_AGENTS.md. First explore the repository and classify its evidence and
task-specific workflows. Keep AGENTS.md to a concise baseline plus routing,
confirm that Claude Code loads it (check imports relative to their files),
optimize PLANS.md as a durable index only when evidence supports it, preserve
critical safeguards and existing project content, and do not invent guidance.
Audit skills and references for narrow triggers, authoritative ownership, and
selective loading.
${RULE_COVERAGE_PROMPT}
Validate semantic retention, reference integrity, representative routing, and
idempotence, then report before/after UTF-8 byte measurements. If the repository
is not sufficiently scaffolded to support reliable guidance,
stop without changing instructions or marking the template applied.
Otherwise, mark applied only when the skill's conditions are satisfied.
===== END CLAUDE CODE INITIALIZATION PROMPT =====`;
}

function reconciliationPrompt(): string {
	return `Copy everything between the markers into a Claude Code session opened at the project root.

===== BEGIN CLAUDE CODE RECONCILIATION PROMPT =====
/${RECONCILE_SKILL} Reconcile the existing instruction architecture with the
refreshed TEMPLATE_AGENTS.md. Run its task-relevance, context-optimization, and
reference-routing checks; confirm that Claude Code loads AGENTS.md; preserve
local adaptations, critical safeguards, and user-owned content; and propagate
behavior-focused verification guidance. Prefer tests that exercise actual
production behavior. Do not treat source-text, string-presence, regex,
snapshot, symbol-count, or duplicated test-local production logic as functional
verification unless the text itself is the contract. Do not expand
reconciliation into unrelated legacy test-suite cleanup.
${RULE_COVERAGE_PROMPT}
Report before/after UTF-8 byte measurements and unresolved ambiguity,
validate the result, and mark applied only when the skill's conditions are met.
===== END CLAUDE CODE RECONCILIATION PROMPT =====`;
}

export async function syncProject(
	options: Options,
	action: "init" | "sync" = "sync",
): Promise<void> {
	const { cwd } = options;
	requireDirectory(cwd);
	const latest = await getLatestVersion();
	if (compareVersions(PACKAGE.version, latest) < 0)
		throw new Error(
			`Installed: ${PACKAGE.version}\nLatest:    ${latest}\nPublished guidelines are newer than this local build. Rerun with:\n  pnpm dlx ${PACKAGE.name}@latest project ${action} --cwd '${cwd.replaceAll("'", "'\\''")}'`,
		);
	const agentsFile = join(cwd, "AGENTS.md");
	const stagedTemplate = join(cwd, "TEMPLATE_AGENTS.md");
	const desired = Buffer.from(readText(TEMPLATE_FILE));
	const sourceHash = sha256(desired);
	const state = loadProjectState(cwd);
	if (existsSync(stagedTemplate)) {
		const currentHash = sha256(read(stagedTemplate));
		if (currentHash === sourceHash) console.log(`unchanged: ${stagedTemplate}`);
		else {
			write(stagedTemplate, desired);
			console.log(`refreshed template reference: ${stagedTemplate}`);
		}
	} else {
		write(stagedTemplate, desired);
		console.log(`created template reference: ${stagedTemplate}`);
	}
	state.version = 1;
	state.template = {
		...state.template,
		availableHash: sourceHash,
		availableVersion: PACKAGE.version,
	};
	saveProjectState(cwd, state);
	if (!existsSync(agentsFile)) {
		write(agentsFile, PROJECT_SCAFFOLD);
		console.log(`created project instructions file: ${agentsFile}`);
	}
	const loading = instructionLoading(cwd, options.claudeHome);
	if (!loading.loadsAgents) console.warn(`warning: ${loading.detail}`);
	const needsInitialization =
		readText(agentsFile).trim() === PROJECT_SCAFFOLD.trim();
	registerProject(options.claudeHome, cwd);
	console.log(
		needsInitialization ? initializationPrompt() : reconciliationPrompt(),
	);
}

export function registerProjectCommand(options: Options): void {
	requireDirectory(options.cwd);
	registerProject(options.claudeHome, options.cwd);
	console.log(`registered: ${realpathSync(options.cwd)}`);
}

export function auditProject(options: Options): void {
	requireDirectory(options.cwd);
	const project = realpathSync(options.cwd);
	const quotedProject = JSON.stringify(project);
	console.log(`Project: ${quotedProject}

Copy everything between the markers into a Claude Code session opened at the project root.

===== BEGIN CLAUDE CODE PROJECT INSTRUCTION AUDIT PROMPT =====
/${AUDIT_SKILL} Audit the project at ${quotedProject} and optimize its
instruction architecture and relevant verification strategy. Semantically
partition AGENTS.md and PLANS.md where evidence supports selective loading,
confirm that Claude Code loads AGENTS.md, preserve safeguards, user-owned
content, durable local decisions, authoritative ownership, and actionable
reference routing, and review relevant tests for regression value and test
quality.

Prefer tests that execute actual production behavior. Identify source-text,
string-presence, regex, snapshot, symbol-count, or duplicated test-local logic
used as a proxy for functional behavior. Replace such tests only when their
legitimate regression contract can be covered through the real production
boundary or a small justified test seam. Preserve tests where text itself is the
contract, and report ambiguous or disproportionately costly rewrites instead of
guessing.

Apply only unambiguous cleanup, check expected second-run idempotence, validate
every change, and report before/after UTF-8 byte measurements without syncing
templates or changing project reconciliation state.
===== END CLAUDE CODE PROJECT INSTRUCTION AUDIT PROMPT =====`);
}

interface ProjectStatus {
	availableHash?: string | null;
	availableVersion?: string;
	appliedHash?: string;
	status: string;
}

export function evaluateProjectStatus(
	cwd: string,
	reference: TemplateReference,
): ProjectStatus {
	requireDirectory(cwd);
	const stagedTemplate = join(cwd, "TEMPLATE_AGENTS.md");
	const state = loadProjectState(cwd);
	const availableHash = state.template.availableHash ?? null;
	const localHash = existsSync(stagedTemplate)
		? sha256(read(stagedTemplate))
		: null;
	if (!localHash) {
		return { status: "not initialized (run claude-kit project sync)" };
	}
	const details = {
		availableHash,
		availableVersion: state.template.availableVersion ?? "unknown",
		appliedHash: state.template.appliedHash ?? "never",
	};
	if (!existsSync(join(cwd, "AGENTS.md"))) {
		return { status: "AGENTS.md missing (reconcile the template first)" };
	}
	const updateAvailable = templateUpdateAvailable(
		reference,
		state.template.availableVersion,
		availableHash,
	);
	// The other kit may have staged the exact update already. Warn before
	// suggesting sync when it would replace actual local edits.
	const updateAlreadyStaged = updateAvailable && localHash === reference.hash;
	if (
		!updateAlreadyStaged &&
		isTemplateHash(availableHash) &&
		localHash !== availableHash
	) {
		return {
			...details,
			status: "local template changed; review it before syncing",
		};
	}
	if (updateAvailable) {
		return {
			...details,
			status: "kit template update available; run project sync",
		};
	}
	if (state.template.appliedHash !== localHash) {
		return { ...details, status: "reconciliation required" };
	}
	return { ...details, status: "up to date" };
}

export function projectStatus(options: Options): void {
	const status = evaluateProjectStatus(options.cwd, sharedTemplate());
	console.log(`Project: ${options.cwd}`);
	if (!status.availableVersion) {
		console.log(`Status: ${status.status}`);
		return;
	}
	console.log(
		`Available: ${status.availableVersion} (${status.availableHash ?? "untracked"})`,
	);
	console.log(`Applied:   ${status.appliedHash}`);
	console.log(`Status: ${status.status}`);
	if (status.status === "up to date")
		console.log(
			`Template hashes match. To check rule coverage, run /${RECONCILE_SKILL} in Claude Code.`,
		);
	console.log(
		`Instructions: ${instructionLoading(options.cwd, options.claudeHome).detail}`,
	);
}

export function markApplied(options: Options): void {
	const { cwd } = options;
	requireDirectory(cwd);
	const stagedTemplate = join(cwd, "TEMPLATE_AGENTS.md");
	const agentsFile = join(cwd, "AGENTS.md");
	if (!existsSync(stagedTemplate))
		throw new Error(`Missing ${stagedTemplate}; run project sync first.`);
	if (!existsSync(agentsFile))
		throw new Error(
			`Missing ${agentsFile}; reconcile the template into AGENTS.md first.`,
		);
	const state = loadProjectState(cwd);
	state.version = 1;
	state.template = {
		...state.template,
		appliedHash: sha256(read(stagedTemplate)),
		appliedAt: new Date().toISOString(),
	};
	saveProjectState(cwd, state);
	console.log(`recorded template reconciliation: ${stagedTemplate}`);
}
