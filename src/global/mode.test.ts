import { NATIVE_GUIDANCE, PACKAGE, ROUTING_RULE } from "../package.js";
import {
	assert,
	cpSync,
	existsSync,
	join,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	rmSync,
	run,
	runFailing,
	runRoutingHook,
	test,
	tmpdir,
	writeFileSync,
} from "../test-support/cli.js";
import { STATE_FILE } from "./mode.js";

test("fresh Native installs, mode switches and reinstalls isolate routing and preserve local configuration", () => {
	const home = mkdtempSync(join(tmpdir(), "claude-modes-"));
	const settings = join(home, "settings.json");
	const rule = join(home, ROUTING_RULE);
	const reviewer = join(home, "agents", "code-reviewer.md");
	const custom = join(home, "agents", "local.md");
	const personal = {
		model: "sonnet",
		effortLevel: "medium",
		hooks: {
			UserPromptSubmit: [{ hooks: [{ type: "command", command: "my-hook" }] }],
		},
	};
	const global = (...args: string[]) =>
		run(["global", ...args, "--claude-home", home]);
	const config = () => JSON.parse(readFileSync(settings, "utf8"));
	try {
		mkdirSync(join(home, "agents"));
		writeFileSync(custom, "# Local role");
		writeFileSync(settings, JSON.stringify(personal));
		global("install");
		assert.match(global("list").stdout, /Mode: Native/);
		assert.match(readFileSync(rule, "utf8"), /independent review/);
		assert.doesNotMatch(readFileSync(rule, "utf8"), /code-reviewer/);
		assert.equal(existsSync(reviewer), false);
		assert.equal(config().hooks.SessionStart.length, 1);
		assert.deepEqual(
			config().hooks.UserPromptSubmit,
			personal.hooks.UserPromptSubmit,
		);
		assert.equal(config().hooks.SubagentStart, undefined);
		for (const hook_event_name of ["SubagentStart", "UserPromptSubmit"])
			assert.equal(runRoutingHook(home, { hook_event_name }), "");
		global("install", "--mode=managed");
		global("install");
		assert.match(global("doctor").stdout, /Mode: Managed/);
		assert.match(readFileSync(rule, "utf8"), /code-reviewer/);
		assert.equal(config().hooks.UserPromptSubmit.length, 2);
		assert.equal(config().hooks.SubagentStart.length, 1);
		assert.ok(existsSync(reviewer));
		const edited = join(home, "agents", "implementer.md");
		writeFileSync(edited, "# Local edits");
		global("install", "--mode", "native");
		global("install");
		assert.equal(existsSync(reviewer), false);
		assert.equal(readFileSync(edited, "utf8"), "# Local edits");
		assert.equal(readFileSync(custom, "utf8"), "# Local role");
		assert.deepEqual(
			config().hooks.UserPromptSubmit,
			personal.hooks.UserPromptSubmit,
		);
		assert.equal(config().hooks.SubagentStart, undefined);
		assert.equal(config().hooks.SessionStart.length, 1);
		assert.match(global("doctor").stdout, /Routing hooks: disabled in Native/);
		global("uninstall");
		assert.deepEqual(config(), personal);
		assert.equal(existsSync(rule), false);
		assert.equal(readFileSync(edited, "utf8"), "# Local edits");
	} finally {
		rmSync(home, { recursive: true, force: true });
	}
});

test("pre-mode homes keep Managed until explicitly switched, and version check distinguishes stale assets", () => {
	const home = mkdtempSync(join(tmpdir(), "claude-upgrade-"));
	const stateFile = join(home, STATE_FILE);
	const cli = (...args: string[]) =>
		run([...args, "--claude-home", home], {
			env: { CLAUDE_KIT_LATEST_VERSION: PACKAGE.version },
		});
	try {
		cli("global", "install", "--mode", "managed");
		const old = JSON.parse(readFileSync(stateFile, "utf8"));
		delete old.mode;
		old.version = "0.2.0";
		writeFileSync(stateFile, JSON.stringify(old));
		const check = cli("version", "check").stdout;
		assert.match(check, /Global setup 0\.2\.0 is outdated/);
		assert.doesNotMatch(check, /claude-kit is up to date/);
		assert.match(cli("global", "install").stdout, /Kept existing Managed/);
		assert.doesNotMatch(cli("version", "check").stdout, /outdated/);
		assert.match(cli("global", "list").stdout, /Mode: Managed/);
		cli("global", "install", "--mode", "native");
		assert.match(cli("global", "list").stdout, /Mode: Native/);
	} finally {
		rmSync(home, { recursive: true, force: true });
	}
});

test("a copied Claude home cannot remove roles from its original installation", () => {
	const root = mkdtempSync(join(tmpdir(), "claude-copied-"));
	const home = join(root, "original");
	const copy = join(root, "copy");
	try {
		run(["global", "install", "--mode", "managed", "--claude-home", home]);
		cpSync(home, copy, { recursive: true });
		assert.match(
			runFailing([
				"global",
				"install",
				"--mode",
				"native",
				"--claude-home",
				copy,
			]).stderr,
			/paths do not match this Claude home/,
		);
		for (const path of [home, copy])
			assert.ok(existsSync(join(path, "agents", "code-reviewer.md")));
	} finally {
		rmSync(root, { recursive: true, force: true });
	}
});

test("a pre-applied Native rule retains ownership across subsequent switches", () => {
	const home = mkdtempSync(join(tmpdir(), "claude-aligned-"));
	const env = { CLAUDE_CONFIG_DIR: home };
	try {
		run(["global", "install", "--mode=managed"], { env });
		writeFileSync(join(home, ROUTING_RULE), readFileSync(NATIVE_GUIDANCE));
		run(["global", "install", "--mode=native"], { env });
		assert.match(
			run(["global", "list"], { env }).stdout,
			/Native guidance: installed/,
		);
		run(["global", "install", "--mode=managed"], { env });
		assert.match(
			readFileSync(join(home, ROUTING_RULE), "utf8"),
			/code-reviewer/,
		);
	} finally {
		rmSync(home, { recursive: true, force: true });
	}
});

test("invalid mode arguments fail before writing, and switching protects customized routing", () => {
	const root = mkdtempSync(join(tmpdir(), "claude-invalid-"));
	const home = join(root, "home");
	const env = { CLAUDE_CONFIG_DIR: home };
	try {
		for (const args of [
			["install", "--mode"],
			["install", "--mode", "bad"],
			["install", "--mode=native", "--mode=managed"],
			["list", "--mode=native"],
			["install", "--moed", "native"],
		]) {
			runFailing(["global", ...args], { env });
			assert.equal(existsSync(home), false);
		}
		run(["global", "install", "--mode=managed"], { env });
		const rule = join(home, ROUTING_RULE);
		writeFileSync(rule, "# Edited policy");
		const settings = readFileSync(join(home, "settings.json"), "utf8");
		assert.match(
			runFailing(["global", "install", "--mode=native"], { env }).stderr,
			/Preserved local routing/,
		);
		assert.equal(readFileSync(rule, "utf8"), "# Edited policy");
		assert.equal(readFileSync(join(home, "settings.json"), "utf8"), settings);
		assert.ok(existsSync(join(home, "agents", "code-reviewer.md")));
		run(["global", "install", "--mode=native", "--force"], { env });
		run(["global", "uninstall"], { env });
		assert.equal(readFileSync(rule, "utf8"), "# Edited policy");
	} finally {
		rmSync(root, { recursive: true, force: true });
	}
});
