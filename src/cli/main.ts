import {
	doctorGlobal,
	installGlobal,
	listGlobal,
	listProjectsGlobal,
	removeProjectsGlobal,
	uninstallGlobal,
} from "../global/commands.js";
import { PACKAGE } from "../package.js";
import {
	auditProject,
	markApplied,
	projectStatus,
	registerProjectCommand,
	syncProject,
} from "../project/commands.js";
import { checkVersion } from "../version.js";
import { parse } from "./options.js";

function help(): void {
	console.log(`claude-kit ${PACKAGE.version}

Usage:
  claude-kit <command> [options]

Commands:
  global install       Install or upgrade the shared CLI and configure delegation.
  global list          Show mode, routing, hooks, skills, agents, and recommended tools.
  global doctor        Check the active mode, hooks, and recommended tools.
  global projects      Check all registered projects against the shared kit template.
  global projects remove
                       Interactively remove registered project records.
  global uninstall     Remove package-owned files and hooks, restoring replaced files.
  project init         Initialize project files after checking the latest npm release.
  project sync         Refresh the template after checking the latest npm release.
  project audit        Print an explicit project-instruction audit prompt.
  project status       Show template sync and application status.
  project mark-applied Record a completed reconciliation without checking rule coverage.
  project register     Register a project without changing its files.
  version check        Check for CLI updates and outdated global assets.
  -h, --help           Show this help.
  -v, --version        Print the installed version.

Options by command:
  global install
    --claude-home PATH  Use a Claude Code home other than CLAUDE_CONFIG_DIR or ~/.claude.
    --force             Replace modified files managed by claude-kit.
    --mode native|managed
                        Native lets Claude choose delegation (default on fresh installs).
                        Managed installs named roles and explicit routing.
                        Updates remember the mode. Existing pre-mode installs stay Managed.

  global list, global projects, global projects remove, global uninstall
    --claude-home PATH  Use a Claude Code home other than CLAUDE_CONFIG_DIR or ~/.claude.

  global doctor
    --claude-home PATH  Use a Claude Code home other than CLAUDE_CONFIG_DIR or ~/.claude.
    --cwd PATH         Check a project directory other than the current directory.

  version check
    --claude-home PATH  Check global assets in the selected Claude home.

  project init, project sync
    --cwd PATH  Use a project directory other than the current directory.
                npm access is required; stale or unverifiable builds fail before writes.

  project audit, project status, project mark-applied
    --cwd PATH  Use a project directory other than the current directory.

  project register
    --cwd PATH          Use a project directory other than the current directory.
    --claude-home PATH  Use a Claude Code home other than CLAUDE_CONFIG_DIR or ~/.claude.

Choose the main session's model and effort in Claude Code with /model and /effort.

Examples:
  ${process.platform === "win32" ? `pnpm add --global ${PACKAGE.name}@latest && claude-kit global install` : `pnpm dlx ${PACKAGE.name}@latest global install`}
  claude-kit global install --mode native
  claude-kit global install --mode managed
  claude-kit global install --force
  claude-kit project sync --cwd /path/to/project
  claude-kit project audit --cwd /path/to/project
  claude-kit project status --cwd /path/to/project`);
}

export async function main(
	argv: string[] = process.argv.slice(2),
): Promise<void> {
	const options = parse(argv);
	if (
		options.positionals.includes("--version") ||
		options.positionals.includes("-v")
	) {
		console.log(PACKAGE.version);
		return;
	}
	if (
		!options.positionals.length ||
		options.positionals.includes("--help") ||
		options.positionals.includes("-h")
	) {
		help();
		return;
	}
	const [scope, action] = options.positionals;
	if (options.mode && (scope !== "global" || action !== "install"))
		throw new Error("--mode is only available with global install.");
	if (scope === "global" && action === "install") {
		if (options.positionals.length > 2)
			throw new Error(`Unexpected argument: ${options.positionals[2]}`);
		await installGlobal(options);
	} else if (scope === "global" && action === "list") listGlobal(options);
	else if (scope === "global" && action === "doctor") doctorGlobal(options);
	else if (
		scope === "global" &&
		action === "projects" &&
		options.positionals[2] === "remove"
	)
		await removeProjectsGlobal(options.claudeHome);
	else if (scope === "global" && action === "projects")
		listProjectsGlobal(options);
	else if (scope === "global" && action === "uninstall")
		uninstallGlobal(options);
	else if (scope === "project" && (action === "init" || action === "sync"))
		await syncProject(options, action);
	else if (scope === "project" && action === "status") projectStatus(options);
	else if (scope === "project" && action === "audit") auditProject(options);
	else if (scope === "project" && action === "register")
		registerProjectCommand(options);
	else if (scope === "project" && action === "mark-applied")
		markApplied(options);
	else if (scope === "version" && action === "check")
		await checkVersion(options.claudeHome);
	else throw new Error(`Unknown command: ${options.positionals.join(" ")}`);
}
