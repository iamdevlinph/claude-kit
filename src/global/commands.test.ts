import {
	assert,
	existsSync,
	join,
	mkdirSync,
	mkdtempSync,
	ROOT,
	readdirSync,
	readFileSync,
	rmSync,
	run,
	runFailing,
	test,
	tmpdir,
	writeFileSync,
} from "../test-support/cli.js";

const routingRule = (home: string) =>
	join(home, "rules", "claude-kit-subagent-routing.md");
const settingsHandlers = (settings: string, event: string) =>
	(
		JSON.parse(readFileSync(settings, "utf8")) as {
			hooks?: Record<string, { hooks: { args?: string[] }[] }[]>;
		}
	).hooks?.[event]?.flatMap((group) => group.hooks) ?? [];

test("global install and uninstall manage only package-owned files", () => {
	const root = mkdtempSync(join(tmpdir(), "claude-kit-global-"));
	const home = join(root, ".claude");
	try {
		mkdirSync(home);
		const settings = join(home, "settings.json");
		const originalSettings = {
			model: "opus",
			permissions: { allow: ["Bash(git status)"] },
			hooks: {
				SessionStart: [
					{
						matcher: "startup",
						hooks: [{ type: "command", command: "existing-hook" }],
					},
				],
			},
		};
		writeFileSync(settings, `${JSON.stringify(originalSettings, null, 2)}\n`);
		writeFileSync(join(home, "CLAUDE.md"), "# Personal guidance\n");

		run(["global", "install", "--claude-home", home, "--mode", "managed"]);
		assert.deepEqual(readdirSync(join(home, "agents")).sort(), [
			"code-reviewer.md",
			"implementer.md",
			"quick-implementer.md",
		]);
		assert.equal(
			readFileSync(routingRule(home), "utf8"),
			readFileSync(join(ROOT, "assets", "SUBAGENT_ROUTING.md"), "utf8"),
		);
		assert.equal(
			readFileSync(join(home, "CLAUDE.md"), "utf8"),
			"# Personal guidance\n",
		);
		const installed = JSON.parse(readFileSync(settings, "utf8"));
		assert.equal(installed.model, "opus");
		assert.deepEqual(installed.permissions, originalSettings.permissions);
		assert.deepEqual(
			installed.hooks.SessionStart.slice(0, 1),
			originalSettings.hooks.SessionStart,
		);
		const hookScript = join(home, "claude-kit", "routing-hook.js");
		assert.equal(installed.hooks.SessionStart.length, 2);
		assert.equal(installed.hooks.SessionStart[1].matcher, "^(startup|resume)$");
		assert.deepEqual(installed.hooks.SessionStart[1].hooks[0].args, [
			hookScript,
		]);
		assert.ok(existsSync(hookScript));
		for (const event of ["UserPromptSubmit", "SubagentStart"]) {
			const handlers = settingsHandlers(settings, event);
			assert.equal(handlers.length, 1);
			assert.deepEqual(handlers[0]?.args, [hookScript]);
		}
		for (const skill of [
			"claude-kit-audit-agents",
			"claude-kit-reconcile-agents",
		])
			assert.equal(
				readFileSync(join(home, "skills", skill, "SKILL.md"), "utf8"),
				readFileSync(join(ROOT, "assets", "skills", skill, "SKILL.md"), "utf8"),
			);

		const coverage = readFileSync(
			join(home, "skills", "claude-kit-reconcile-agents", "SKILL.md"),
			"utf8",
		);
		assert.match(coverage, /inventory every rule in the full staged template/);
		assert.match(
			coverage,
			/Personal or global guidance, code patterns[\s\S]*cannot establish coverage/,
		);
		assert.match(
			coverage,
			/Report coverage totals and the location of both feature review obligations/,
		);

		run(["global", "install", "--claude-home", home]);
		for (const event of ["UserPromptSubmit", "SubagentStart"])
			assert.equal(settingsHandlers(settings, event).length, 1);

		assert.equal(settingsHandlers(settings, "SessionStart").length, 2);

		const reviewer = join(home, "agents", "code-reviewer.md");
		writeFileSync(reviewer, `${readFileSync(reviewer, "utf8")}\nLocal edit.\n`);
		const reinstall = run(["global", "install", "--claude-home", home]);
		assert.match(reinstall.stderr, /preserved modified/);

		run(["global", "uninstall", "--claude-home", home]);
		assert.match(readFileSync(reviewer, "utf8"), /Local edit/);
		assert.equal(existsSync(join(home, "agents", "implementer.md")), false);
		assert.equal(existsSync(routingRule(home)), false);
		assert.equal(existsSync(hookScript), false);
		assert.equal(
			existsSync(join(home, "skills", "claude-kit-reconcile-agents")),
			false,
		);
		assert.deepEqual(
			JSON.parse(readFileSync(settings, "utf8")),
			originalSettings,
		);
		assert.equal(existsSync(join(home, ".claude-kit-state.json")), false);
	} finally {
		rmSync(root, { recursive: true, force: true });
	}
});

test("global install creates settings.json when missing and uninstall removes it", () => {
	const root = mkdtempSync(join(tmpdir(), "claude-kit-settings-"));
	const home = join(root, ".claude");
	try {
		run(["global", "install", "--claude-home", home]);
		assert.ok(existsSync(join(home, "settings.json")));
		run(["global", "uninstall", "--claude-home", home]);
		assert.equal(existsSync(join(home, "settings.json")), false);
	} finally {
		rmSync(root, { recursive: true, force: true });
	}
});

test("global install refuses a malformed settings.json without changing it", () => {
	const root = mkdtempSync(join(tmpdir(), "claude-kit-bad-settings-"));
	const home = join(root, ".claude");
	try {
		mkdirSync(home);
		for (const invalid of ["{ not json", "[]"]) {
			writeFileSync(join(home, "settings.json"), invalid);
			const result = runFailing(["global", "install", "--claude-home", home]);
			assert.match(result.stderr, /must contain a JSON object/);
			assert.equal(readFileSync(join(home, "settings.json"), "utf8"), invalid);
			assert.deepEqual(readdirSync(home), ["settings.json"]);
		}
	} finally {
		rmSync(root, { recursive: true, force: true });
	}
});

test("global install uses CLAUDE_CONFIG_DIR when no home flag is given", () => {
	const root = mkdtempSync(join(tmpdir(), "claude-kit-config-dir-"));
	const home = join(root, "custom-claude");
	try {
		run(["global", "install"], { env: { CLAUDE_CONFIG_DIR: home } });
		assert.ok(existsSync(routingRule(home)));
	} finally {
		rmSync(root, { recursive: true, force: true });
	}
});

for (const [name, expected] of [
	["claude-kit-reconcile-agents", /claude-kit project mark-applied/],
	["claude-kit-audit-agents", /smallest practical task context/],
] as const) {
	test(`global install restores a replaced user ${name} skill on uninstall`, () => {
		const root = mkdtempSync(join(tmpdir(), "claude-kit-user-skill-"));
		const home = join(root, ".claude");
		const skillDir = join(home, "skills", name);
		const skill = join(skillDir, "SKILL.md");
		try {
			mkdirSync(skillDir, { recursive: true });
			writeFileSync(skill, "# User skill\n");
			const preserved = run(["global", "install", "--claude-home", home]);
			assert.match(preserved.stderr, /preserved modified or pre-existing file/);
			assert.equal(readFileSync(skill, "utf8"), "# User skill\n");

			run(["global", "install", "--claude-home", home, "--force"]);
			assert.match(readFileSync(skill, "utf8"), expected);
			run(["global", "uninstall", "--claude-home", home]);
			assert.equal(readFileSync(skill, "utf8"), "# User skill\n");
		} finally {
			rmSync(root, { recursive: true, force: true });
		}
	});
}

test("global list summarizes routing, hooks, skills, agents, and ownership", () => {
	const root = mkdtempSync(join(tmpdir(), "claude-kit-list-"));
	const home = join(root, ".claude");
	try {
		run(["global", "install", "--claude-home", home, "--mode=managed"]);
		writeFileSync(
			join(home, "agents", "my-agent.md"),
			"---\nname: my-agent\ndescription: Mine.\nmodel: haiku\n---\n",
		);
		const result = run(["global", "list", "--claude-home", home]);
		assert.match(result.stdout, /Routing rule: installed/);
		assert.match(result.stdout, /Routing hooks: installed/);
		assert.match(result.stdout, /Reconciliation skill: installed/);
		assert.match(result.stdout, /Audit skill: installed/);
		assert.match(result.stdout, /code-reviewer — opus, high \(managed\)/);
		assert.match(result.stdout, /implementer — opus, high \(managed\)/);
		assert.match(
			result.stdout,
			/quick-implementer — haiku, medium \(managed\)/,
		);
		assert.match(result.stdout, /my-agent — haiku, not set \(unmanaged\)/);
	} finally {
		rmSync(root, { recursive: true, force: true });
	}
});

test("installed agents and routing carry the Claude Code contracts", () => {
	const agent = (name: string) =>
		readFileSync(join(ROOT, "assets", "agents", `${name}.md`), "utf8");
	const frontmatter = (contents: string) =>
		/^---\n([\s\S]*?)\n---\n/.exec(contents)?.[1] ?? "";

	const implementer = frontmatter(agent("implementer"));
	assert.match(implementer, /^name: implementer$/m);
	assert.match(implementer, /^model: opus$/m);
	assert.match(implementer, /^effort: high$/m);
	assert.match(implementer, /^disallowedTools: Agent$/m);

	const reviewer = frontmatter(agent("code-reviewer"));
	assert.match(reviewer, /^model: opus$/m);
	assert.match(reviewer, /^effort: high$/m);
	assert.match(
		reviewer,
		/^disallowedTools: Edit, Write, NotebookEdit, Agent$/m,
	);

	const quick = frontmatter(agent("quick-implementer"));
	assert.match(quick, /^model: haiku$/m);
	assert.match(quick, /^effort: medium$/m);
	assert.match(quick, /explicitly asks for quick-implementer/);

	for (const name of ["implementer", "code-reviewer", "quick-implementer"])
		assert.doesNotMatch(agent(name), /gpt-|Delegating to custom|apply_patch/);

	const routing = readFileSync(
		join(ROOT, "assets", "SUBAGENT_ROUTING.md"),
		"utf8",
	);
	assert.match(routing, /built-in `Explore`/);
	assert.match(routing, /built-in `Plan`/);
	assert.match(routing, /thoroughness \(quick, medium, or very thorough\)/);
	assert.match(routing, /size alone must not\s+trigger `implementer`/);
	assert.match(routing, /quick-implementer.*explicit manual delegation/s);
	assert.doesNotMatch(routing, /`planner`|`code-explorer`|60 seconds|gpt-/);

	const audit = readFileSync(
		join(ROOT, "assets", "skills", "claude-kit-audit-agents", "SKILL.md"),
		"utf8",
	);
	assert.match(audit, /^disable-model-invocation: true$/m);
	assert.match(audit, /Never run `project sync`/);
	const reconcile = readFileSync(
		join(ROOT, "assets", "skills", "claude-kit-reconcile-agents", "SKILL.md"),
		"utf8",
	);
	assert.match(reconcile, /`@AGENTS\.md` line/);
	assert.match(
		reconcile,
		/Never run `claude-kit project sync` on the user's behalf/,
	);
	assert.doesNotMatch(
		`${audit}${reconcile}`,
		/codex|\$claude-kit|AGENTS\.override/i,
	);
});
