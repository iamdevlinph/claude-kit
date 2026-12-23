import { existsSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";
import { readText } from "../files.js";

const PROJECT_FILES = [
	"CLAUDE.md",
	join(".claude", "CLAUDE.md"),
	"CLAUDE.local.md",
];

// Check direct project imports only. Do not follow arbitrary references from
// parent instructions or treat examples in fenced code as active imports.
function importsProject(file: string, agents: string): boolean {
	let fence: string | undefined;
	for (const line of readText(file).split(/\r?\n/)) {
		const marker = /^\s*(`{3,}|~{3,})/.exec(line)?.[1];
		if (fence) {
			if (marker?.startsWith(fence) && line.trim() === marker)
				fence = undefined;
			continue;
		}
		if (marker) {
			fence = marker;
			continue;
		}
		const path = /^\s*@(.+?AGENTS\.md|AGENTS\.md)\s*$/.exec(line)?.[1];
		if (path && resolve(dirname(file), path) === agents) return true;
	}
	return false;
}

export function instructionLoading(cwd: string, claudeHome: string) {
	const agents = resolve(cwd, "AGENTS.md");
	const personal = new Set([
		resolve(claudeHome, "CLAUDE.md"),
		join(homedir(), ".claude", "CLAUDE.md"),
	]);
	const present: string[] = [];
	let directory = resolve(cwd);
	while (true) {
		for (const name of PROJECT_FILES) {
			const file = join(directory, name);
			if (personal.has(file) || !existsSync(file)) continue;
			const label = relative(cwd, file);
			try {
				if (!statSync(file).isFile()) continue;
				if (importsProject(file, agents))
					return {
						loadsAgents: true,
						detail: `AGENTS.md loads through the @${relative(dirname(file), agents).split("\\").join("/")} import in ${label}`,
					};
			} catch {
				return {
					loadsAgents: false,
					detail: `Could not check project instructions in ${label}.`,
				};
			}
			present.push(label);
		}
		const parent = dirname(directory);
		if (parent === directory) break;
		directory = parent;
	}
	if (!present.length)
		return { loadsAgents: true, detail: "AGENTS.md loads directly" };
	const suggestion = present.includes(join(".claude", "CLAUDE.md"))
		? "@../AGENTS.md in .claude/CLAUDE.md"
		: "@AGENTS.md in the project root CLAUDE.md";
	return {
		loadsAgents: false,
		detail: `${present.join(", ")} stops Claude Code from loading AGENTS.md by default. Check direct imports or add ${suggestion}.`,
	};
}
