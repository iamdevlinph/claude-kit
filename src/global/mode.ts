import type { GlobalState } from "./state.js";

export const STATE_FILE = ".claude-kit-state.json";
export const MODES = ["native", "managed"] as const;
export type Mode = (typeof MODES)[number];
export const DEFAULT_MODE = MODES[0];
export const MODE_LABEL = { native: "Native", managed: "Managed" } as const;

export function isMode(value: unknown): value is Mode {
	return MODES.some((mode) => value === mode);
}

export function installedMode(state: GlobalState): Mode | undefined {
	if (state.mode) return state.mode;
	// Pre-mode installs always installed routing. Preserve them on updates.
	if (state.hooks || Object.keys(state.files).length) return "managed";
}
