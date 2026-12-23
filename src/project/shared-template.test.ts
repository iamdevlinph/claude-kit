import { execFileSync } from "node:child_process";
import {
	assert,
	copyFileSync,
	join,
	mkdirSync,
	mkdtempSync,
	ROOT,
	readFileSync,
	rmSync,
	spawnSync,
	test,
	tmpdir,
	writeFileSync,
} from "../test-support/cli.js";

test("shared sync imports exact canonical bytes and protects local work when checking drift", () => {
	const root = mkdtempSync(join(tmpdir(), "kit-template-"));
	const source = join(root, "upstream");
	const script = join(root, "scripts", "shared-template.mjs");
	const template = "TEMPLATE_AGENTS.md";
	const text = "# Shared Agent Defaults\n\nPreserve this guidance.\n";
	const invoke = (action: string) =>
		spawnSync(process.execPath, [script, action, source], {
			encoding: "utf8",
			cwd: root,
		});
	try {
		execFileSync("git", ["init", "--quiet", root]);
		for (const dir of ["scripts", "assets", "upstream"])
			mkdirSync(join(root, dir));
		copyFileSync(join(ROOT, "scripts", "shared-template.mjs"), script);
		writeFileSync(
			join(source, "package.json"),
			JSON.stringify({ name: "@iamdevlinph/codex-kit" }),
		);
		writeFileSync(join(source, template), text);
		const result = invoke("sync");
		assert.equal(result.status, 0, result.stderr);
		for (const path of [template, join("assets", template)])
			assert.equal(readFileSync(join(root, path), "utf8"), text);
		assert.equal(invoke("check").status, 0);
		writeFileSync(join(root, template), "Local edits");
		assert.match(invoke("check").stderr, /Template drift/);
		assert.match(invoke("sync").stderr, /Review local template changes/);
		assert.equal(readFileSync(join(root, template), "utf8"), "Local edits");
	} finally {
		rmSync(root, { recursive: true, force: true });
	}
});
