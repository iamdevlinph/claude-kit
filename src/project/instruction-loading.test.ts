import { PACKAGE } from "../package.js";
import {
	assert,
	join,
	mkdirSync,
	mkdtempSync,
	rmSync,
	run,
	test,
	tmpdir,
	writeFileSync,
} from "../test-support/cli.js";

test("default instruction discovery checks ancestors and resolves imports from their own directories", () => {
	const root = mkdtempSync(join(tmpdir(), "claude-instructions-"));
	const project = join(root, "project");
	const home = join(root, ".claude");
	const settings = join(project, ".claude", "CLAUDE.md");
	const cli = (action: string) =>
		run(["project", action, "--cwd", project], {
			env: {
				CLAUDE_CONFIG_DIR: home,
				CLAUDE_KIT_LATEST_VERSION: PACKAGE.version,
			},
		});
	try {
		mkdirSync(join(project, ".claude"), { recursive: true });
		mkdirSync(home);
		writeFileSync(join(home, "CLAUDE.md"), "# Personal");
		assert.doesNotMatch(cli("init").stderr, /warning/);
		writeFileSync(join(root, "CLAUDE.md"), "@AGENTS.md\n");
		assert.match(cli("status").stdout, /\.\.[\\/]CLAUDE\.md stops/);
		writeFileSync(settings, "@AGENTS.md\n~~~\n@../AGENTS.md\n~~~\n");
		assert.match(
			cli("sync").stderr,
			/add @\.\.\/AGENTS\.md in \.claude\/CLAUDE\.md/,
		);
		writeFileSync(settings, "@../AGENTS.md\n");
		assert.match(
			cli("status").stdout,
			/loads through the @\.\.\/AGENTS\.md import/,
		);
	} finally {
		rmSync(root, { recursive: true, force: true });
	}
});
