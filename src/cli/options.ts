import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { isMode, type Mode } from "../global/mode.js";

export interface Options {
	cwd: string;
	claudeHome: string;
	mode?: Mode;
	force: boolean;
	positionals: string[];
}

export function parse(argv: string[]): Options {
	const options: Options = {
		cwd: process.cwd(),
		claudeHome: resolve(
			process.env.CLAUDE_CONFIG_DIR || join(homedir(), ".claude"),
		),
		force: false,
		positionals: [],
	};
	for (let index = 0; index < argv.length; index++) {
		const arg = argv[index];
		if (arg === undefined) continue;
		if (arg === "--force") options.force = true;
		else if (arg === "--mode" || arg.startsWith("--mode=")) {
			const value =
				arg === "--mode" ? argv[++index] : arg.slice("--mode=".length);
			if (!isMode(value)) throw new Error("--mode requires native or managed.");
			if (options.mode) throw new Error("Specify --mode only once.");
			options.mode = value;
		} else if (arg === "--cwd" || arg === "--claude-home") {
			const value = argv[++index];
			if (!value || value.startsWith("--"))
				throw new Error(`${arg} requires a path.`);
			if (arg === "--cwd") options.cwd = resolve(value);
			else options.claudeHome = resolve(value);
		} else options.positionals.push(arg);
	}
	return options;
}
