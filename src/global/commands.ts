import { existsSync, mkdirSync, readdirSync, rmSync, statSync } from "node:fs";
import { join } from "node:path";
import type { Options } from "../cli/options.js";
import { readText } from "../files.js";
import { AUDIT_SKILL, KIT_DIR, MANAGED_SKILLS, PACKAGE } from "../package.js";
import { checkInstall, installAssets } from "./assets.js";
import { installRoutingHooks, uninstallRoutingHooks } from "./hooks.js";
import { DEFAULT_MODE, installedMode, MODE_LABEL, STATE_FILE } from "./mode.js";
import {
	formatProjectsTable,
	projectRows,
	removeProjectsInteractively,
} from "./projects.js";
import {
	formatToolDiagnostics,
	recommendedTools,
} from "./recommended-tools.js";
import { installShared } from "./shared/install.js";
import {
	type GlobalState,
	loadState,
	restoreFile,
	saveState,
} from "./state.js";
import { fileStatus, modeStatus } from "./status.js";

const removeIfEmptyDirectory = (directory: string) => {
	if (
		existsSync(directory) &&
		statSync(directory).isDirectory() &&
		!readdirSync(directory).length
	)
		rmSync(directory, { recursive: true });
};

export async function installGlobal(options: Options): Promise<void> {
	const home = options.claudeHome;
	const prior = loadState(home);
	const mode = options.mode ?? installedMode(prior) ?? DEFAULT_MODE;
	checkInstall(home, mode, prior, options.force);
	await installShared((node) => {
		mkdirSync(home, { recursive: true });
		const next: GlobalState = {
			version: PACKAGE.version,
			mode,
			files: installAssets(home, prior, mode, options.force),
			hooks: installRoutingHooks(home, mode, prior.hooks, node),
		};
		saveState(home, next);
	});
	console.log(`claude-kit ${PACKAGE.version} installed under ${home}`);
	console.log(
		`Mode: ${MODE_LABEL[mode]}. Start a new Claude Code session to apply changes.`,
	);
	if (!prior.mode && installedMode(prior) && !options.mode)
		console.log(
			"Kept existing Managed routing. To switch, run claude-kit global install --mode native.",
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
	console.log(`Claude home: ${home}`);
	console.log(
		`Kit state: ${existsSync(join(home, STATE_FILE)) ? state.version : "not installed"}`,
	);
	console.log(modeStatus(home, state));
	console.log(formatToolDiagnostics(recommendedTools(options)));
	for (const skill of MANAGED_SKILLS)
		console.log(
			`${skill === AUDIT_SKILL ? "Audit" : "Reconciliation"} skill: ${fileStatus(
				state,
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

	for (const filename of agents) {
		const file = join(agentsDir, filename);
		const contents = readText(file);
		console.log(
			`  ${frontmatterField(contents, "name")} — ${frontmatterField(contents, "model")}, ${frontmatterField(contents, "effort")} (${installedMode(state) === "managed" && fileStatus(state, `agents/${filename}`, file) === "installed" ? "managed" : "unmanaged"})`,
		);
	}
}

export function doctorGlobal(options: Options): void {
	console.log(modeStatus(options.claudeHome, loadState(options.claudeHome)));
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
