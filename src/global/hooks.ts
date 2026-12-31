import { existsSync, rmSync } from "node:fs";
import { join } from "node:path";
import { backup, isRecord, readJsonObject, readText, write } from "../files.js";
import { ROUTING_HOOK } from "../package.js";
import type { Mode } from "./mode.js";
import type { HooksState } from "./state.js";

const HOOK_TIMEOUT_SECONDS = 5;

// Exec form: Claude Code spawns the runtime directly with the script path as one
// argument, so paths with spaces or quotes need no shell quoting.
const hookCommand = (
	file: string,
	node = "node",
): Pick<HooksState, "command" | "args"> => ({
	command: node,
	args: [file],
});

const isManagedHandler = (
	handler: unknown,
	state: Pick<HooksState, "command" | "args">,
): boolean =>
	isRecord(handler) &&
	handler.command === state.command &&
	Array.isArray(handler.args) &&
	handler.args.length === state.args.length &&
	handler.args.every((arg, index) => arg === state.args[index]);

function removeHookHandlers(
	root: Record<string, unknown>,
	state: Pick<HooksState, "command" | "args">,
): void {
	const hooks = root.hooks;
	if (!isRecord(hooks)) return;
	for (const [event, groupsValue] of Object.entries(hooks)) {
		if (!Array.isArray(groupsValue)) continue;
		const groups = groupsValue.flatMap((groupValue) => {
			if (!isRecord(groupValue) || !Array.isArray(groupValue.hooks))
				return [groupValue];
			const handlers = groupValue.hooks.filter(
				(handler) => !isManagedHandler(handler, state),
			);
			return handlers.length ? [{ ...groupValue, hooks: handlers }] : [];
		});
		if (groups.length) hooks[event] = groups;
		else delete hooks[event];
	}
}

export function installedHooks(
	state: HooksState | null | undefined,
): Set<string> {
	const events = new Set<string>();
	if (!state || !existsSync(state.target)) return events;
	let root: Record<string, unknown>;
	try {
		root = readJsonObject(state.target);
	} catch {
		return events;
	}
	const hooks = isRecord(root.hooks) ? root.hooks : {};
	for (const [event, groups] of Object.entries(hooks)) {
		if (
			Array.isArray(groups) &&
			groups.some(
				(group) =>
					isRecord(group) &&
					Array.isArray(group.hooks) &&
					group.hooks.some((handler) => isManagedHandler(handler, state)),
			)
		)
			events.add(event);
	}
	return events;
}

export function installRoutingHooks(
	home: string,
	mode: Mode,
	previous?: HooksState | null,
	node?: string,
): HooksState {
	const target = join(home, "settings.json");
	const command = hookCommand(join(home, ROUTING_HOOK), node);
	const created = previous?.created ?? !existsSync(target);
	const root = readJsonObject(target);
	if (previous) removeHookHandlers(root, previous);
	removeHookHandlers(root, command);
	const hooks = isRecord(root.hooks) ? root.hooks : {};
	root.hooks = hooks;
	const handler = {
		type: "command",
		...command,
		timeout: HOOK_TIMEOUT_SECONDS,
	};
	hooks.SessionStart = [
		...(Array.isArray(hooks.SessionStart) ? hooks.SessionStart : []),
		{
			matcher: "^(startup|resume)$",
			hooks: [{ ...handler, statusMessage: "Checking recommended tools" }],
		},
	];
	if (mode === "managed") {
		hooks.UserPromptSubmit = [
			...(Array.isArray(hooks.UserPromptSubmit) ? hooks.UserPromptSubmit : []),
			{ hooks: [{ ...handler, statusMessage: "Loading subagent routing" }] },
		];
		hooks.SubagentStart = [
			...(Array.isArray(hooks.SubagentStart) ? hooks.SubagentStart : []),
			{ hooks: [{ ...handler, statusMessage: "Briefing delegated worker" }] },
		];
	}
	const updated = `${JSON.stringify(root, null, 2)}\n`;
	const original = existsSync(target) ? readText(target) : "";
	if (updated !== original) {
		backup(target);
		write(target, updated);
		console.log(`updated: ${target}`);
	}
	return { target, ...command, created };
}

export function uninstallRoutingHooks(state: HooksState): void {
	if (!existsSync(state.target)) {
		console.warn(`preserved missing settings file: ${state.target}`);
		return;
	}
	const root = readJsonObject(state.target);
	removeHookHandlers(root, state);
	if (isRecord(root.hooks) && !Object.keys(root.hooks).length)
		delete root.hooks;
	backup(state.target);
	if (state.created && !Object.keys(root).length) rmSync(state.target);
	else write(state.target, `${JSON.stringify(root, null, 2)}\n`);
	console.log(`removed managed routing hooks from: ${state.target}`);
}
