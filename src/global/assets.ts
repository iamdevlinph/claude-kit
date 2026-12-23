import { existsSync, lstatSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { read, readJsonObject, sha256 } from "../files.js";
import {
	AGENTS_DIR,
	MANAGED_SKILLS,
	NATIVE_GUIDANCE,
	ROUTING_FILE,
	ROUTING_HOOK_FILE,
	ROUTING_RULE,
	SKILLS_DIR,
} from "../package.js";
import { installedMode, type Mode } from "./mode.js";
import {
	assetTarget,
	type GlobalState,
	installFile,
	restoreFile,
} from "./state.js";

export const agentFiles = () =>
	readdirSync(AGENTS_DIR)
		.filter((name) => name.endsWith(".md"))
		.sort();

const guidance = (mode: Mode) =>
	mode === "native" ? NATIVE_GUIDANCE : ROUTING_FILE;

// Check the shared rule before changing any files. An edited Managed rule
// left active in Native would still force named agents on every request.
export function checkInstall(
	home: string,
	mode: Mode,
	prior: GlobalState,
	force: boolean,
): void {
	readJsonObject(join(home, "settings.json"));
	const target = join(home, ROUTING_RULE);
	if (force || !existsSync(target) || installedMode(prior) === mode) return;
	const hash = sha256(read(target));
	const previous = prior.files.routing;
	if (hash === sha256(read(guidance(mode)))) return;
	if (
		previous?.target === target &&
		previous.ownership !== "preexisting" &&
		previous.hash === hash
	)
		return;
	throw new Error(
		`Preserved local routing rule: ${target}. Move local guidance to a separate rule or use --force to back up and replace this file.`,
	);
}

export function installAssets(
	home: string,
	prior: GlobalState,
	mode: Mode,
	force: boolean,
): GlobalState["files"] {
	const files: GlobalState["files"] = {};
	function install(key: string, source: string) {
		const target = assetTarget(home, key);
		// Keep user-owned links intact even if they resolve to a Kit role.
		if (
			key.startsWith("agents/") &&
			lstatSync(target, { throwIfNoEntry: false })?.isSymbolicLink()
		) {
			console.warn(`Preserved linked custom agent: ${target}`);
			return;
		}
		const record = installFile(source, target, key, prior, force);
		if (record) files[key] = record;
	}
	install("routing", guidance(mode));
	if (mode === "managed") {
		for (const name of agentFiles())
			install(`agents/${name}`, join(AGENTS_DIR, name));
	}
	for (const skill of MANAGED_SKILLS)
		install(`skills/${skill}/SKILL.md`, join(SKILLS_DIR, skill, "SKILL.md"));
	install("routing-hook", ROUTING_HOOK_FILE);
	for (const [key, record] of Object.entries(prior.files)) {
		if (key in files || record.ownership === "preexisting") continue;
		if (
			key.startsWith("agents/") &&
			!lstatSync(record.target, { throwIfNoEntry: false })?.isFile()
		)
			continue;
		if (
			!existsSync(record.target) ||
			sha256(read(record.target)) !== record.hash ||
			(record.ownership === "replaced" &&
				(!record.backup || !existsSync(record.backup)))
		) {
			console.warn(`preserved modified or unrestorable file: ${record.target}`);
			files[key] = record;
		} else restoreFile(record);
	}
	return files;
}
