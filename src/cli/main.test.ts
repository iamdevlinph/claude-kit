import { assert, CLI, run, spawnSync, test } from "../test-support/cli.js";

test("help describes every command and its options", () => {
	const help = run(["--help"]).stdout;
	for (const command of [
		"global install",
		"global list",
		"global doctor",
		"global projects",
		"global projects remove",
		"global uninstall",
		"project init",
		"project sync",
		"project audit",
		"project status",
		"project mark-applied",
		"project register",
		"version check",
		"-h, --help",
		"-v, --version",
	]) {
		assert.match(help, new RegExp(command.replaceAll("-", "\\-")));
	}
	assert.doesNotMatch(help, /global configure/);
	assert.match(help, /--mode native\|managed/);
	assert.match(help, /default on fresh installs/);
	assert.match(
		help,
		/npm access is required; stale or unverifiable builds fail before writes/,
	);
	assert.match(help, /global install\n\s+--claude-home PATH[^\n]+\n\s+--force/);
	assert.match(
		help,
		/global list, global projects, global projects remove, global uninstall\n\s+--claude-home PATH/,
	);
	assert.match(help, /project init, project sync\n\s+--cwd PATH/);
	assert.match(
		help,
		/project register\n\s+--cwd PATH[^\n]+\n\s+--claude-home PATH/,
	);
	assert.match(help, /\/model and \/effort/);
});

test("short help and version flags match their long forms", () => {
	assert.equal(run(["-h"]).stdout, run(["--help"]).stdout);
	assert.equal(run(["-v"]).stdout, run(["--version"]).stdout);
	assert.equal(run(["-h", "-v"]).stdout, run(["--version"]).stdout);
});

test("removed and unknown commands fail instead of doing nothing", () => {
	const result = spawnSync(process.execPath, [CLI, "global", "configure"], {
		encoding: "utf8",
	});
	assert.notEqual(result.status, 0);
	assert.match(result.stderr, /Unknown command: global configure/);
});
