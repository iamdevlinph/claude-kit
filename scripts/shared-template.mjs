import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const template = "TEMPLATE_AGENTS.md";
const copies = [template, `assets/${template}`];
const [action, source, ref, ...extra] = process.argv.slice(2);
if (
	!["check", "sync"].includes(action) ||
	(source === "--ref" ? !ref : ref !== undefined) ||
	extra.length
) {
	throw new Error(
		"Usage: shared-template.mjs sync|check [codex-kit-path | --ref revision]",
	);
}

async function canonicalTemplate() {
	if (source && source !== "--ref") {
		const manifest = JSON.parse(
			readFileSync(join(source, "package.json"), "utf8"),
		);
		if (manifest.name !== "@iamdevlinph/codex-kit") {
			throw new Error("Expected a Codex Kit checkout.");
		}
		return readFileSync(join(source, template));
	}
	const url = new URL(
		`https://api.github.com/repos/iamdevlinph/codex-kit/contents/${template}`,
	);
	url.searchParams.set("ref", ref ?? "main");
	const response = await fetch(url, {
		headers: { Accept: "application/vnd.github.raw+json" },
		signal: AbortSignal.timeout(20_000),
	});
	if (!response.ok)
		throw new Error(
			`Cannot read Codex Kit template (HTTP ${response.status}).`,
		);
	return Buffer.from(await response.arrayBuffer());
}

const content = await canonicalTemplate();
if (!content.toString().startsWith("# Shared Agent Defaults\n")) {
	throw new Error("Unexpected Codex Kit template. No files changed.");
}
const changed = copies.filter((file) => {
	const path = join(root, file);
	return !existsSync(path) || !content.equals(readFileSync(path));
});
if (changed.length) {
	if (action === "check") {
		throw new Error(
			`Template drift in ${changed.join(", ")}. Run pnpm sync:shared against the same Codex Kit source.`,
		);
	}
	const dirty = execFileSync(
		"git",
		["status", "--porcelain", "--", ...changed],
		{
			cwd: root,
			encoding: "utf8",
		},
	);
	if (dirty)
		throw new Error(`Review local template changes before syncing:\n${dirty}`);
	for (const file of changed) writeFileSync(join(root, file), content);
}
console.log("Both Claude Kit template copies match Codex Kit.");
