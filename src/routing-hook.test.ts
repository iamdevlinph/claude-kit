import {
	assert,
	join,
	mkdtempSync,
	rmSync,
	run,
	runRoutingHook,
	test,
	tmpdir,
} from "./test-support/cli.js";

interface HookOutput {
	hookSpecificOutput: { hookEventName: string; additionalContext: string };
}

test("routing hook reminds each turn and briefs subagents", () => {
	const root = mkdtempSync(join(tmpdir(), "claude-kit-routing-hook-"));
	const home = join(root, ".claude");
	try {
		run(["global", "install", "--claude-home", home, "--mode", "managed"]);

		const prompt = JSON.parse(
			runRoutingHook(home, {
				hook_event_name: "UserPromptSubmit",
				prompt: "Implement the plan.",
			}),
		) as HookOutput;
		assert.equal(prompt.hookSpecificOutput.hookEventName, "UserPromptSubmit");
		assert.match(
			prompt.hookSpecificOutput.additionalContext,
			/Subagent Routing policy/,
		);
		assert.match(
			prompt.hookSpecificOutput.additionalContext,
			/Agent definitions, not the policy, determine each agent's model/,
		);

		const started = JSON.parse(
			runRoutingHook(home, {
				hook_event_name: "SubagentStart",
				agent_id: "worker-1",
				agent_type: "implementer",
			}),
		) as HookOutput;
		assert.equal(started.hookSpecificOutput.hookEventName, "SubagentStart");
		assert.match(
			started.hookSpecificOutput.additionalContext,
			/delegated implementer subagent[\s\S]*without further delegation/,
		);

		assert.equal(
			runRoutingHook(home, {
				hook_event_name: "PreToolUse",
				tool_name: "Edit",
			}),
			"",
		);
	} finally {
		rmSync(root, { recursive: true, force: true });
	}
});

test("routing hook stays silent when the routing rule was removed", () => {
	const root = mkdtempSync(join(tmpdir(), "claude-kit-routing-hook-"));
	const home = join(root, ".claude");
	try {
		run(["global", "install", "--claude-home", home, "--mode", "managed"]);
		rmSync(join(home, "rules", "claude-kit-subagent-routing.md"));
		assert.equal(
			runRoutingHook(home, { hook_event_name: "UserPromptSubmit" }),
			"",
		);
	} finally {
		rmSync(root, { recursive: true, force: true });
	}
});
