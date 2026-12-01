/**
 * Shell launch configuration for v2 terminals.
 *
 * Behavioral reference: apps/desktop/src/main/lib/agent-setup/shell-wrappers.ts
 *
 * Upstream patterns:
 * - VS Code: ZDOTDIR for zsh, --init-file for bash, --init-command for fish
 * - Kitty: KITTY_ORIG_ZDOTDIR for zsh, ENV for bash, XDG_DATA_DIRS for fish
 */
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";

/** Does not default to /bin/zsh — falls back to /bin/sh (POSIX-guaranteed). */
export function resolveLaunchShell(baseEnv: Record<string, string>): string {
	if (process.platform === "win32") {
		return baseEnv.COMSPEC || "cmd.exe";
	}
	return baseEnv.SHELL || "/bin/sh";
}

export function getSubsupersetShellPaths(subsupersetHomeDir: string): {
	BIN_DIR: string;
	ZSH_DIR: string;
	BASH_DIR: string;
} {
	return {
		BIN_DIR: path.join(subsupersetHomeDir, "bin"),
		ZSH_DIR: path.join(subsupersetHomeDir, "zsh"),
		BASH_DIR: path.join(subsupersetHomeDir, "bash"),
	};
}

function getShellName(shell: string): string {
	return path.basename(shell);
}

/** Matches desktop shell-wrappers.ts fish init: idempotent PATH prepend + shell-ready OSC marker. */
function buildFishInitCommand(binDir: string): string {
	const escaped = binDir
		.replaceAll("\\", "\\\\")
		.replaceAll('"', '\\"')
		.replaceAll("$", "\\$");
	return [
		`set -l _subsuperset_bin "${escaped}"`,
		`contains -- "$_subsuperset_bin" $PATH`,
		`or set -gx PATH "$_subsuperset_bin" $PATH`,
		`function _subsuperset_shell_ready --on-event fish_prompt`,
		`printf '\\033]777;subsuperset-shell-ready\\007'`,
		`functions -e _subsuperset_shell_ready`,
		`end`,
	].join("; ");
}

export interface ShellBootstrapParams {
	shell: string;
	baseEnv: Record<string, string>;
	subsupersetHomeDir: string;
}

/**
 * Private bootstrap env for shell startup redirection.
 * Only zsh needs env vars (ZDOTDIR). Bash/fish use args only.
 */
export function getShellBootstrapEnv(
	params: ShellBootstrapParams,
): Record<string, string> {
	const { shell, baseEnv, subsupersetHomeDir } = params;
	const shellName = getShellName(shell);
	const paths = getSubsupersetShellPaths(subsupersetHomeDir);

	if (shellName === "zsh") {
		const zshrc = path.join(paths.ZSH_DIR, ".zshrc");
		if (existsSync(zshrc)) {
			return {
				SUBSUPERSET_ORIG_ZDOTDIR: baseEnv.ZDOTDIR || baseEnv.HOME || homedir(),
				ZDOTDIR: paths.ZSH_DIR,
			};
		}
	}

	return {};
}

export interface ShellLaunchParams {
	shell: string;
	subsupersetHomeDir: string;
}

export function getShellLaunchArgs(params: ShellLaunchParams): string[] {
	const { shell, subsupersetHomeDir } = params;
	const shellName = getShellName(shell);
	const paths = getSubsupersetShellPaths(subsupersetHomeDir);

	if (shellName === "zsh") {
		return ["-l"];
	}

	if (shellName === "bash") {
		const rcfile = path.join(paths.BASH_DIR, "rcfile");
		if (existsSync(rcfile)) {
			return ["--rcfile", rcfile];
		}
		return ["-l"];
	}

	if (shellName === "fish") {
		return ["-l", "--init-command", buildFishInitCommand(paths.BIN_DIR)];
	}

	if (shellName === "sh" || shellName === "ksh") {
		return ["-l"];
	}

	return [];
}
