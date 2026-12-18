import { readFileSync, realpathSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { isAbsolute, join, resolve } from "node:path";
import { isRecord } from "../files.js";

const PONYTAIL_ID = "ponytail@ponytail";
const CODEGRAPH_ID = "codegraph";
const MAX_CONFIG_BYTES = 16 * 1024 * 1024;

type JsonObject = Record<string, unknown>;

function record(value: unknown): JsonObject | undefined {
	return isRecord(value) && !Array.isArray(value) ? value : undefined;
}

// Only inspect regular JSON files. No subprocesses, network, or plugin loading.
function config(file: string): JsonObject | undefined {
	try {
		const stat = statSync(file);
		if (!stat.isFile() || stat.size > MAX_CONFIG_BYTES) return undefined;
		return record(JSON.parse(readFileSync(file, "utf8")));
	} catch (error) {
		return isRecord(error) && error.code === "ENOENT" ? {} : undefined;
	}
}

// Reject explicit network/device paths rather than probing them from a hook.
export function isLocalAbsolutePath(path: string): boolean {
	return (
		isAbsolute(path) &&
		(process.platform !== "win32" || /^[A-Za-z]:[\\/]/.test(path))
	);
}

function canonical(path: string): string {
	try {
		return realpathSync(path);
	} catch {
		return resolve(path);
	}
}

function samePath(a: string, b: string): boolean {
	const x = canonical(a);
	const y = canonical(b);
	return process.platform === "win32"
		? x.toLowerCase() === y.toLowerCase()
		: x === y;
}

function namedServer(source: JsonObject | undefined): JsonObject | undefined {
	return record(record(source?.mcpServers)?.[CODEGRAPH_ID]);
}

function contains(value: unknown, name: string): boolean {
	return Array.isArray(value) && value.includes(name);
}

function getPluginState(
	registry: JsonObject | undefined,
	project: string,
): boolean | undefined {
	if (!registry) return undefined;
	if (!Object.keys(registry).length) return false;
	const plugins = record(registry.plugins);
	if (registry.version !== 2 || !plugins) return undefined;
	const entries = plugins[PONYTAIL_ID];
	if (entries === undefined) return false;
	if (!Array.isArray(entries)) return undefined;
	let unknown = false;
	for (const value of entries) {
		const entry = record(value);
		if (!entry) {
			unknown = true;
			continue;
		}
		if (entry.scope !== "user") {
			if (entry.scope !== "local" && entry.scope !== "project") {
				unknown = true;
				continue;
			}
			if (
				typeof entry.projectPath !== "string" ||
				!isLocalAbsolutePath(entry.projectPath)
			) {
				unknown = true;
				continue;
			}
			if (!samePath(entry.projectPath, project)) continue;
		}
		if (
			typeof entry.installPath !== "string" ||
			!isLocalAbsolutePath(entry.installPath)
		) {
			unknown = true;
			continue;
		}
		try {
			if (statSync(entry.installPath).isDirectory()) return true;
		} catch (error) {
			if (!isRecord(error) || error.code !== "ENOENT") unknown = true;
		}
	}
	return unknown ? undefined : false;
}

export function readClaudeInventory(home: string, project: string) {
	// A custom Claude config directory stores its own .claude.json, unlike the
	// default ~/.claude directory whose state is in the user's home directory.
	const state = config(
		samePath(home, join(homedir(), ".claude"))
			? join(homedir(), ".claude.json")
			: join(home, ".claude.json"),
	);
	const projects = record(state?.projects);
	const projectEntry = Object.entries(projects ?? {}).find(
		([path]) => isLocalAbsolutePath(path) && samePath(path, project),
	);
	const local = record(projectEntry?.[1]);
	const projectMcp = config(join(project, ".mcp.json"));
	const settings = [
		config(join(home, "settings.json")),
		config(join(project, ".claude", "settings.json")),
		config(join(project, ".claude", "settings.local.json")),
	];
	const mcp =
		namedServer(local) ?? namedServer(projectMcp) ?? namedServer(state);
	const fromProject = !namedServer(local) && !!namedServer(projectMcp);
	const mcpDisabled =
		contains(local?.disabledMcpServers, CODEGRAPH_ID) ||
		(fromProject &&
			[local, ...settings].some((entry) =>
				contains(entry?.disabledMcpjsonServers, CODEGRAPH_ID),
			));
	const installed = getPluginState(
		config(join(home, "plugins", "installed_plugins.json")),
		project,
	);
	let enabled: unknown;
	for (const source of settings) {
		const value = record(source?.enabledPlugins)?.[PONYTAIL_ID];
		if (value !== undefined) enabled = value;
	}
	return {
		mcp,
		mcpDisabled,
		mcpUnknown:
			!state ||
			!projectMcp ||
			(state.projects !== undefined && !projects) ||
			(!!projectEntry && !local) ||
			settings.some((entry) => !entry) ||
			[local, projectMcp, state].some(
				(entry) =>
					entry?.mcpServers !== undefined &&
					(!record(entry.mcpServers) ||
						(record(entry.mcpServers)?.[CODEGRAPH_ID] !== undefined &&
							!namedServer(entry))),
			),
		pluginInstalled: installed === true,
		pluginEnabled: enabled === true,
		pluginUnknown:
			installed === undefined ||
			settings.some(
				(entry) =>
					!entry ||
					(entry.enabledPlugins !== undefined && !record(entry.enabledPlugins)),
			) ||
			(enabled !== undefined && typeof enabled !== "boolean"),
	};
}
