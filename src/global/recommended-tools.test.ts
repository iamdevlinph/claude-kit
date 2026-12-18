import {
	assert,
	join,
	mkdirSync,
	mkdtempSync,
	rmSync,
	run,
	spawnSync,
	test,
	tmpdir,
	writeFileSync,
} from "../test-support/cli.js";

test("startup and doctor inspect local, scoped tools without executing them", () => {
	const root = mkdtempSync(join(tmpdir(), "claude-kit-tools-"));
	const home = join(root, "custom-home");
	const project = join(root, "project");
	const cwd = join(project, "nested");
	const bin = join(project, "node_modules", ".bin");
	const cache = join(home, "plugins", "cache", "ponytail");
	const registry = join(home, "plugins", "installed_plugins.json");
	const state = join(home, ".claude.json");
	const settings = join(home, "settings.json");
	const pluginId = "ponytail@ponytail";
	const json = (file: string, value: unknown) =>
		writeFileSync(file, JSON.stringify(value));
	try {
		mkdirSync(cwd, { recursive: true });
		mkdirSync(join(project, ".git"));
		mkdirSync(bin, { recursive: true });
		mkdirSync(cache, { recursive: true });
		mkdirSync(join(project, ".claude"));
		run(["global", "install", "--claude-home", home]);
		const env = { PATH: bin };
		const hook = (source = "startup") => {
			const result = spawnSync(
				process.execPath,
				[join(home, "claude-kit", "routing-hook.js")],
				{
					cwd: root,
					env: { ...process.env, ...env },
					input: JSON.stringify({
						hook_event_name: "SessionStart",
						source,
						cwd,
					}),
					encoding: "utf8",
				},
			);
			assert.equal(result.status, 0, result.stderr);
			return result.stdout;
		};
		const doctor = () =>
			run(["global", "doctor", "--claude-home", home, "--cwd", cwd], {
				cwd: root,
				env,
			}).stdout;

		const missing = JSON.parse(hook());
		assert.match(missing.systemMessage, /CodeGraph CLI — Not found/);
		assert.match(missing.systemMessage, /CodeGraph MCP — Not configured/);
		assert.match(missing.systemMessage, /Ponytail — Not installed/);
		assert.equal(missing.hookSpecificOutput, undefined);
		assert.equal(hook("compact"), "");
		assert.equal(hook("clear"), "");

		writeFileSync(
			join(bin, process.platform === "win32" ? "codegraph.cmd" : "codegraph"),
			"not executable code",
			{ mode: 0o755 },
		);
		json(state, {
			mcpServers: { codegraph: { command: "codegraph" } },
			projects: { [project]: { disabledMcpServers: ["codegraph"] } },
		});
		json(registry, {
			version: 2,
			plugins: { [pluginId]: [{ scope: "user", installPath: cache }] },
		});
		json(settings, { enabledPlugins: { [pluginId]: true } });
		json(join(project, ".claude", "settings.local.json"), {
			enabledPlugins: { [pluginId]: false },
		});
		const disabled = JSON.parse(hook("resume")).systemMessage;
		assert.match(disabled, /CodeGraph MCP — Disabled/);
		assert.match(
			disabled,
			/CodeGraph project index — Current project is not indexed/,
		);
		assert.match(disabled, /Ponytail — Disabled/);

		json(state, { mcpServers: { codegraph: { command: "codegraph" } } });
		json(join(project, ".claude", "settings.local.json"), {});
		mkdirSync(join(project, ".codegraph"));
		writeFileSync(join(project, ".codegraph", "codegraph.db"), "fixture");
		assert.equal(hook(), "");
		assert.match(doctor(), /CodeGraph CLI: Installed/);
		assert.match(doctor(), /Ponytail: Installed and enabled/);

		json(state, {});
		json(join(project, ".mcp.json"), {
			mcpServers: { codegraph: { command: "codegraph" } },
		});
		json(registry, {
			version: 2,
			plugins: {
				[pluginId]: [
					{ scope: "project", projectPath: project, installPath: cache },
				],
			},
		});
		json(settings, {});
		json(join(project, ".claude", "settings.json"), {
			enabledPlugins: { [pluginId]: true },
		});
		assert.equal(hook(), "");
		json(registry, {
			version: 2,
			plugins: {
				[pluginId]: [
					{ scope: "project", projectPath: root, installPath: cache },
				],
			},
		});
		assert.match(JSON.parse(hook()).systemMessage, /Ponytail — Not installed/);
		assert.match(doctor(), /\/plugin install ponytail@ponytail/);

		json(state, { projects: { [project]: [] } });
		assert.match(doctor(), /Could not verify Claude MCP configuration/);

		writeFileSync(registry, "invalid JSON");
		writeFileSync(join(project, ".mcp.json"), "invalid JSON");
		assert.equal(hook(), "");
		const unknown = doctor();
		assert.match(unknown, /Could not verify Claude plugin configuration/);
		assert.match(unknown, /Could not verify Claude MCP configuration/);
		assert.doesNotMatch(unknown, /Not installed|Not configured/);
		assert.match(
			run(["global", "list", "--claude-home", home, "--cwd", cwd], { env })
				.stdout,
			/Recommended tools:/,
		);
	} finally {
		rmSync(root, { recursive: true, force: true });
	}
});
