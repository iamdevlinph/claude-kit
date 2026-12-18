import {
	copyFileSync,
	existsSync,
	mkdirSync,
	readdirSync,
	rmSync,
	statSync,
} from "node:fs";
import { join } from "node:path";
import type { Options } from "../cli/options.js";
import { read, readText, sha256 } from "../files.js";
import {
	AGENTS_DIR,
	AUDIT_SKILL,
	KIT_DIR,
	MANAGED_SKILLS,
	PACKAGE,
	ROUTING_FILE,
	ROUTING_HOOK,
	ROUTING_HOOK_FILE,
	ROUTING_RULE,
	SKILLS_DIR,
} from "../package.js";
import {
	hasRoutingHooks,
	installRoutingHooks,
	uninstallRoutingHooks,
} from "./hooks.js";
import {
	formatProjectsTable,
	projectRows,
	removeProjectsInteractively,
} from "./projects.js";
import {
	formatToolDiagnostics,
	recommendedTools,
} from "./recommended-tools.js";
import {
	type GlobalState,
	installFile,
	loadState,
	restoreFile,
	STATE_FILE,
	saveState,
} from "./state.js";

const removeIfEmptyDirectory = (directory: string) => {
	if (
		existsSync(directory) &&
		statSync(directory).isDirectory() &&
		!readdirSync(directory).length
	)
		rmSync(directory, { recursive: true });
};

function managedFiles(home: string): (readonly [string, string, string])[] {
	const agents = readdirSync(AGENTS_DIR)
		.filter((name) => name.endsWith(".md"))
		.sort()
		.map(
			(name) =>
				[
					join(AGENTS_DIR, name),
					join(home, "agents", name),
					`agents/${name}`,
				] as const,
		);
	const skills = MANAGED_SKILLS.map(
		(skill) =>
			[
				join(SKILLS_DIR, skill, "SKILL.md"),
				join(home, "skills", skill, "SKILL.md"),
				`skills/${skill}/SKILL.md`,
			] as const,
	);
	return [
		...agents,
		[ROUTING_FILE, join(home, ROUTING_RULE), "routing"],
		...skills,
		[ROUTING_HOOK_FILE, join(home, ROUTING_HOOK), "routing-hook"],
	];
}

export function installGlobal(options: Options): void {
	const home = options.claudeHome;
	mkdirSync(home, { recursive: true });
	const prior = loadState(home);
	const next: GlobalState = {
		version: PACKAGE.version,
		files: {},
		hooks: null,
	};
	for (const [source, target, key] of managedFiles(home)) {
		const record = installFile(source, target, key, prior, options.force);
		if (record) next.files[key] = record;
	}
	for (const [key, record] of Object.entries(prior.files)) {
		if (key in next.files) continue;
		if (
			!existsSync(record.target) ||
			sha256(read(record.target)) !== record.hash
		) {
			console.warn(
				`preserved stale modified or missing file: ${record.target}`,
			);
			next.files[key] = record;
		} else if (record.ownership === "created") {
			rmSync(record.target);
			console.log(`removed stale: ${record.target}`);
		} else if (
			record.ownership === "replaced" &&
			record.backup &&
			existsSync(record.backup)
		) {
			copyFileSync(record.backup, record.target);
			console.log(`restored stale: ${record.target}`);
		}
	}
	next.hooks = installRoutingHooks(home, prior.hooks);
	saveState(home, next);
	console.log(`claude-kit ${PACKAGE.version} installed under ${home}`);
	console.log(
		"Start a new Claude Code session to load the agents, routing rule, hooks, and skills.",
	);
}

const frontmatterField = (contents: string, key: string): string => {
	const frontmatter = /^---\r?\n([\s\S]*?)\r?\n---/.exec(contents)?.[1] ?? "";
	return (
		new RegExp(`^${key}:\\s*(.+?)\\s*$`, "m")
			.exec(frontmatter)?.[1]
			?.replace(/^["']|["']$/g, "") ?? "not set"
	);
};

export function listGlobal(options: Options): void {
	const home = options.claudeHome;
	const state = loadState(home);
	const fileStatus = (key: string, target: string) => {
		const record = state.files[key];
		if (!existsSync(target)) return "missing";
		return record && sha256(read(target)) === record.hash
			? "installed"
			: "modified or unmanaged";
	};
	console.log(`Claude home: ${home}`);
	console.log(
		`Kit state: ${existsSync(join(home, STATE_FILE)) ? state.version : "not installed"}`,
	);
	console.log(
		`Routing rule: ${fileStatus("routing", join(home, ROUTING_RULE))} (${join(home, ROUTING_RULE)})`,
	);
	console.log(
		`Routing hooks: ${hasRoutingHooks(state.hooks) && fileStatus("routing-hook", join(home, ROUTING_HOOK)) === "installed" ? "installed" : "not installed"}`,
	);
	console.log(formatToolDiagnostics(recommendedTools(options)));
	for (const skill of MANAGED_SKILLS)
		console.log(
			`${skill === AUDIT_SKILL ? "Audit" : "Reconciliation"} skill: ${fileStatus(
				`skills/${skill}/SKILL.md`,
				join(home, "skills", skill, "SKILL.md"),
			)}`,
		);
	console.log("Custom agents:");
	const agentsDir = join(home, "agents");
	const agents = existsSync(agentsDir)
		? readdirSync(agentsDir)
				.filter((name) => name.endsWith(".md"))
				.sort()
		: [];
	if (!agents.length) {
		console.log("  (none)");
		return;
	}
	const managed = new Set(
		Object.values(state.files).map((record) => record.target),
	);
	for (const filename of agents) {
		const file = join(agentsDir, filename);
		const contents = readText(file);
		console.log(
			`  ${frontmatterField(contents, "name")} — ${frontmatterField(contents, "model")}, ${frontmatterField(contents, "effort")} (${managed.has(file) ? "managed" : "unmanaged"})`,
		);
	}
}

export function doctorGlobal(options: Options): void {
	console.log(formatToolDiagnostics(recommendedTools(options), true));
}

export function listProjectsGlobal(options: Options): void {
	console.log(formatProjectsTable(projectRows(options.claudeHome)));
}

export const removeProjectsGlobal = removeProjectsInteractively;

export function uninstallGlobal(options: Options): void {
	const home = options.claudeHome;
	const statePath = join(home, STATE_FILE);
	if (!existsSync(statePath)) {
		console.log(`No installer state at ${statePath}; nothing removed.`);
		return;
	}
	const state = loadState(home);
	for (const record of Object.values(state.files)) restoreFile(record);
	if (state.hooks) uninstallRoutingHooks(state.hooks);
	for (const skill of MANAGED_SKILLS)
		removeIfEmptyDirectory(join(home, "skills", skill));
	removeIfEmptyDirectory(join(home, KIT_DIR));
	rmSync(statePath);
	console.log(`claude-kit uninstalled from ${home}`);
}
