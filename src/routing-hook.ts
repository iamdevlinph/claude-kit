#!/usr/bin/env node

import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { readJsonObject } from "./files.js";
import { STATE_FILE } from "./global/mode.js";
import { recommendedTools, toolReminder } from "./global/recommended-tools.js";

interface HookInput {
	hook_event_name?: string;
	agent_type?: string;
	source?: string;
	cwd?: string;
}

// Installed at <claude home>/claude-kit/routing-hook.js; the routing policy is a
// personal rule that Claude Code loads into every session on its own.
const home = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const routingRule = join(home, "rules", "claude-kit-subagent-routing.md");
const input = JSON.parse(readFileSync(0, "utf8")) as HookInput;

function hookContext(
	event: "UserPromptSubmit" | "SubagentStart",
	context: string,
): string {
	return JSON.stringify({
		hookSpecificOutput: {
			hookEventName: event,
			additionalContext: context,
		},
	});
}

function managedRouting(): boolean {
	try {
		return (
			existsSync(routingRule) &&
			readJsonObject(join(home, STATE_FILE)).mode === "managed"
		);
	} catch {
		return false;
	}
}

if (input.hook_event_name === "UserPromptSubmit" && managedRouting()) {
	process.stdout.write(
		hookContext(
			"UserPromptSubmit",
			"claude-kit: classify this task with the Subagent Routing policy in your " +
				"instructions before acting. When it requires delegation, spawn the exact " +
				"named agent before doing that agent's work. Agent definitions, not the " +
				"policy, determine each agent's model and effort.",
		),
	);
}

if (input.hook_event_name === "SubagentStart" && managedRouting()) {
	process.stdout.write(
		hookContext(
			"SubagentStart",
			`You are the delegated ${input.agent_type ?? "worker"} subagent. ` +
				"Stay within the assigned scope, do the work yourself without further delegation, verify the result, and return concise evidence.",
		),
	);
}

if (
	input.hook_event_name === "SessionStart" &&
	(input.source === "startup" || input.source === "resume")
) {
	try {
		const reminder = toolReminder(
			recommendedTools({ claudeHome: home, cwd: input.cwd ?? process.cwd() }),
		);
		if (reminder)
			process.stdout.write(JSON.stringify({ systemMessage: reminder }));
	} catch {
		// Diagnostics are advisory; do not interrupt a session on failure.
	}
}
