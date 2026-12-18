import { accessSync, constants, existsSync, statSync } from "node:fs";
import { basename, delimiter, dirname, join, resolve } from "node:path";
import { isLocalAbsolutePath, readClaudeInventory } from "./tool-inventory.js";

const PROJECT_MARKERS = [
	".git",
	".codegraph",
	"package.json",
	"Cargo.toml",
	"pyproject.toml",
	"go.mod",
];

export interface ToolScope {
	claudeHome: string;
	cwd: string;
}

interface Diagnostic {
	label: string;
	status: "ready" | "missing" | "disabled" | "uninitialized" | "unknown";
	detail: string;
	action?: string;
}

function executable(file: string): boolean {
	try {
		accessSync(
			file,
			process.platform === "win32" ? constants.F_OK : constants.X_OK,
		);
		return statSync(file).isFile();
	} catch {
		return false;
	}
}

function ancestors(cwd: string): string[] {
	let current = resolve(cwd);
	const paths = [current];
	while (dirname(current) !== current) {
		if (existsSync(join(current, ".git"))) break;
		current = dirname(current);
		paths.push(current);
	}
	return paths;
}

function codegraphAvailable(
	paths: string[],
	mcp: Record<string, unknown> | undefined,
): boolean {
	const command = mcp?.command;
	if (
		typeof command === "string" &&
		isLocalAbsolutePath(command) &&
		/^codegraph(?:\.exe|\.cmd|\.bat)?$/i.test(basename(command)) &&
		executable(command)
	)
		return true;
	const directories = [
		...(process.env.PATH ?? "").split(delimiter).filter(isLocalAbsolutePath),
		...paths.map((path) => join(path, "node_modules", ".bin")),
	];
	const names =
		process.platform === "win32"
			? ["codegraph.exe", "codegraph.cmd", "codegraph.bat", "codegraph"]
			: ["codegraph"];
	return directories.some((dir) =>
		names.some((name) => executable(join(dir, name))),
	);
}

export function recommendedTools(scope: ToolScope): Diagnostic[] {
	const paths = ancestors(scope.cwd);
	const project =
		paths.find((path) => existsSync(join(path, ".git"))) ??
		paths.find((path) =>
			[...PROJECT_MARKERS, ".claude", ".mcp.json"].some((marker) =>
				existsSync(join(path, marker)),
			),
		) ??
		resolve(scope.cwd);
	const inventory = readClaudeInventory(scope.claudeHome, project);
	const mcp = inventory.mcp;
	const cli = codegraphAvailable(paths, mcp);
	const diagnostics: Diagnostic[] = [
		cli
			? { label: "CodeGraph CLI", status: "ready", detail: "Installed" }
			: {
					label: "CodeGraph CLI",
					status: "missing",
					detail: "Not found on PATH or in the project",
					action: "npm install -g @colbymchenry/codegraph",
				},
	];
	diagnostics.push(
		inventory.mcpUnknown
			? {
					label: "CodeGraph MCP",
					status: "unknown",
					detail: "Could not verify Claude MCP configuration",
				}
			: !mcp
				? {
						label: "CodeGraph MCP",
						status: "missing",
						detail: "Not configured",
						action: "codegraph install (select Claude Code)",
					}
				: inventory.mcpDisabled
					? {
							label: "CodeGraph MCP",
							status: "disabled",
							detail: "Disabled",
							action: "Review and enable CodeGraph in /mcp",
						}
					: {
							label: "CodeGraph MCP",
							status: "ready",
							detail: "Configured (approval and connectivity: check /mcp)",
						},
	);
	// Prefer an existing ancestor index; otherwise choose the nearest repository
	// boundary, or a recognized standalone project when no Git root exists.
	const root =
		paths.find((path) => existsSync(join(path, ".codegraph"))) ??
		paths.find((path) => existsSync(join(path, ".git"))) ??
		paths.find((path) =>
			PROJECT_MARKERS.some((marker) => existsSync(join(path, marker))),
		);
	if (root && cli) {
		const index = join(root, ".codegraph", "codegraph.db");
		let indexed = false;
		try {
			indexed = statSync(index).isFile() && statSync(index).size > 0;
		} catch {}
		diagnostics.push(
			indexed
				? {
						label: "CodeGraph project index",
						status: "ready",
						detail: "Present",
					}
				: {
						label: "CodeGraph project index",
						status: "uninitialized",
						detail: "Current project is not indexed",
						action: "codegraph init (from the project root)",
					},
		);
	}
	diagnostics.push(
		inventory.pluginUnknown
			? {
					label: "Ponytail",
					status: "unknown",
					detail: "Could not verify Claude plugin configuration",
				}
			: !inventory.pluginInstalled
				? {
						label: "Ponytail",
						status: "missing",
						detail: "Not installed for this project",
						action:
							"/plugin marketplace add DietrichGebert/ponytail\n/plugin install ponytail@ponytail",
					}
				: inventory.pluginEnabled !== true
					? {
							label: "Ponytail",
							status: "disabled",
							detail: "Disabled or not enabled",
							action: "Enable Ponytail in /plugin, then reload plugins",
						}
					: {
							label: "Ponytail",
							status: "ready",
							detail: "Installed and enabled (loaded status: check /plugin)",
						},
	);
	return diagnostics;
}

export function toolReminder(diagnostics: Diagnostic[]): string {
	const issues = diagnostics.filter(
		({ status }) => status !== "ready" && status !== "unknown",
	);
	if (!issues.length) return "";
	return [
		"Claude Kit — Recommended tools",
		...issues.map(
			({ label, detail, status, action }) =>
				`${label} — ${detail}${status === "uninitialized" && action ? `. Run ${action}.` : ""}`,
		),
		"Run claude-kit global doctor for setup instructions.",
	].join("\n");
}

export function formatToolDiagnostics(
	diagnostics: Diagnostic[],
	detailed = false,
): string {
	return [
		"Recommended tools:",
		...diagnostics.flatMap(({ label, detail, action }) => [
			`  ${label}: ${detail}`,
			...(detailed && action
				? action.split("\n").map((line) => `    ${line}`)
				: []),
		]),
	].join("\n");
}
