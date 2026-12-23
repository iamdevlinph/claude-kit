import { existsSync } from "node:fs";
import { join } from "node:path";
import { read, sha256 } from "../files.js";
import { ROUTING_HOOK, ROUTING_RULE } from "../package.js";
import { agentFiles } from "./assets.js";
import { installedHooks } from "./hooks.js";
import { installedMode, MODE_LABEL } from "./mode.js";
import type { GlobalState } from "./state.js";

export function fileStatus(state: GlobalState, key: string, target: string) {
	const record = state.files[key];
	if (!existsSync(target)) return "missing";
	return record && sha256(read(target)) === record.hash
		? "installed"
		: "modified or unmanaged";
}

export function modeStatus(home: string, state: GlobalState): string {
	const mode = installedMode(state);
	if (!mode) return "Mode: not installed (Native is the default)";
	const managed = mode === "managed";
	const hooks = installedHooks(state.hooks);
	const script =
		fileStatus(state, "routing-hook", join(home, ROUTING_HOOK)) === "installed";
	const prompt = hooks.has("UserPromptSubmit");
	const worker = hooks.has("SubagentStart");
	const rule = join(home, ROUTING_RULE);
	const lines = [
		`Mode: ${MODE_LABEL[mode]}`,
		`${managed ? "Routing rule" : "Native guidance"}: ${fileStatus(state, "routing", rule)} (${rule})`,
		`Startup hook: ${script && hooks.has("SessionStart") ? "installed" : "missing or modified"}`,
		`Routing hooks: ${managed ? (script && prompt && worker ? "installed" : "missing or incomplete") : prompt || worker ? "unexpected" : "disabled in Native"}`,
	];
	for (const name of agentFiles()) {
		const target = join(home, "agents", name);
		if (managed && fileStatus(state, `agents/${name}`, target) !== "installed")
			lines.push(`Warning: missing or customized Managed agent ${name}.`);
		if (!managed && existsSync(target))
			lines.push(`Local agent still available in Native: ${name}`);
	}
	return lines.join("\n");
}
