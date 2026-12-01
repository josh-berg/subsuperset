import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
	SUBSUPERSET_MANAGED_BINARIES,
	type SubsupersetManagedBinary,
} from "./desktop-agent-capabilities";
import { BASH_DIR, BIN_DIR, ZSH_DIR } from "./paths";

export interface ShellWrapperPaths {
	BIN_DIR: string;
	ZSH_DIR: string;
	BASH_DIR: string;
}

const DEFAULT_PATHS: ShellWrapperPaths = {
	BIN_DIR,
	ZSH_DIR,
	BASH_DIR,
};

const modeDiagnosticsLogged = new Set<string>();

function getShellName(shell: string): string {
	return shell.split("/").pop() || shell;
}

/**
 * Shell snippet to save all SUBSUPERSET_* env vars before sourcing user RC files.
 * Used in tandem with {@link SUBSUPERSET_ENV_RESTORE} to prevent user shell
 * configs from overriding Subsuperset-managed environment variables (e.g.
 * SUBSUPERSET_WORKSPACE_NAME).
 *
 * @see https://github.com/AidenIO/subsuperset/issues/2386
 */
const SUBSUPERSET_ENV_SAVE = `_subsuperset_saved_env="$(export -p 2>/dev/null | grep ' SUBSUPERSET_')"`;

/**
 * Shell snippet to restore previously saved SUBSUPERSET_* env vars after
 * sourcing user RC files.
 */
const SUBSUPERSET_ENV_RESTORE = `eval "$_subsuperset_saved_env" 2>/dev/null || true`;

function quoteShellLiteral(value: string): string {
	return `'${value.replaceAll("'", `'"'"'`)}'`;
}

function logModeDiagnostics(shellName: string): void {
	const key = `${shellName}:native`;
	if (modeDiagnosticsLogged.has(key)) return;
	modeDiagnosticsLogged.add(key);
	console.debug(
		`[agent-setup] shell integration mode=native shell=${shellName}`,
	);
}

function writeFileIfChanged(
	filePath: string,
	content: string,
	mode: number,
): boolean {
	const existing = fs.existsSync(filePath)
		? fs.readFileSync(filePath, "utf-8")
		: null;
	if (existing === content) {
		try {
			fs.chmodSync(filePath, mode);
		} catch {
			// Best effort.
		}
		return false;
	}

	fs.writeFileSync(filePath, content, { mode });
	try {
		fs.chmodSync(filePath, mode);
	} catch {
		// Best effort.
	}
	return true;
}

/**
 * Build shell function wrappers for managed binaries (claude, codex, etc.)
 * that prefer BIN_DIR executables over system-installed ones.
 */
function buildManagedCommandPrelude(shellName: string, binDir: string): string {
	if (shellName === "fish") {
		const escapedBinDir = escapeFishDoubleQuoted(binDir);
		return SUBSUPERSET_MANAGED_BINARIES.map(
			(name: SubsupersetManagedBinary) =>
				`functions -q ${name}; and functions -e ${name}
function ${name}
  set -l _subsuperset_wrapper "${escapedBinDir}/${name}"
  if test -x "$_subsuperset_wrapper"; and not test -d "$_subsuperset_wrapper"
    "$_subsuperset_wrapper" $argv
  else
    command ${name} $argv
  end
end`,
		).join("\n");
	}

	return SUBSUPERSET_MANAGED_BINARIES.map(
		(name: SubsupersetManagedBinary) =>
			`unalias ${name} 2>/dev/null || true
${name}() {
  _subsuperset_wrapper=${quoteShellLiteral(`${binDir}/${name}`)}
  if [ -x "$_subsuperset_wrapper" ] && [ ! -d "$_subsuperset_wrapper" ]; then
    "$_subsuperset_wrapper" "$@"
  else
    command ${name} "$@"
  fi
}`,
	).join("\n");
}

/** Build a shell snippet that idempotently prepends BIN_DIR to PATH. */
function buildPathPrependFunction(binDir: string): string {
	return `_subsuperset_prepend_bin() {
  case ":$PATH:" in
    *:${quoteShellLiteral(binDir)}:*) ;;
    *) export PATH=${quoteShellLiteral(binDir)}:"$PATH" ;;
  esac
}
_subsuperset_prepend_bin`;
}

/**
 * Build a zsh precmd hook that re-asserts BIN_DIR in PATH.
 * Tools like mise/asdf register precmd hooks that reconstruct PATH,
 * which can remove our BIN_DIR. This is intentionally best-effort so
 * unusual user zsh configs don't break shell startup.
 */
function buildZshPrecmdHook(binDir: string): string {
	return `typeset -ga precmd_functions 2>/dev/null || true
_subsuperset_ensure_path() {
  case ":$PATH:" in
    *:${quoteShellLiteral(binDir)}:*) ;;
    *) PATH=${quoteShellLiteral(binDir)}:"$PATH" ;;
  esac
}
{
  # Keep our hook last so it wins over other PATH-mutating precmd hooks.
  precmd_functions=(\${precmd_functions:#_subsuperset_ensure_path} _subsuperset_ensure_path)
} 2>/dev/null || true`;
}

function escapeFishDoubleQuoted(value: string): string {
	return value
		.replaceAll("\\", "\\\\")
		.replaceAll('"', '\\"')
		.replaceAll("$", "\\$");
}

export function createZshWrapper(
	paths: ShellWrapperPaths = DEFAULT_PATHS,
): void {
	logModeDiagnostics("zsh");
	const quotedZshDir = quoteShellLiteral(paths.ZSH_DIR);

	// .zshenv is always sourced first by zsh (interactive + non-interactive).
	// Temporarily restore the user's ZDOTDIR while sourcing user config, then
	// switch back so zsh continues through our wrapper chain.
	const zshenvPath = path.join(paths.ZSH_DIR, ".zshenv");
	const zshenvScript = `# Subsuperset zsh env wrapper
${SUBSUPERSET_ENV_SAVE}
_subsuperset_home="\${SUBSUPERSET_ORIG_ZDOTDIR:-$HOME}"
export ZDOTDIR="$_subsuperset_home"
[[ -f "$_subsuperset_home/.zshenv" ]] && source "$_subsuperset_home/.zshenv"
${SUBSUPERSET_ENV_RESTORE}
export ZDOTDIR=${quotedZshDir}
`;
	const wroteZshenv = writeFileIfChanged(zshenvPath, zshenvScript, 0o644);

	// Source user .zprofile with their ZDOTDIR, then restore wrapper ZDOTDIR
	// so startup continues into our .zshrc wrapper.
	const zprofilePath = path.join(paths.ZSH_DIR, ".zprofile");
	const zprofileScript = `# Subsuperset zsh profile wrapper
${SUBSUPERSET_ENV_SAVE}
_subsuperset_home="\${SUBSUPERSET_ORIG_ZDOTDIR:-$HOME}"
export ZDOTDIR="$_subsuperset_home"
[[ -f "$_subsuperset_home/.zprofile" ]] && source "$_subsuperset_home/.zprofile"
${SUBSUPERSET_ENV_RESTORE}
export ZDOTDIR=${quotedZshDir}
`;
	const wroteZprofile = writeFileIfChanged(zprofilePath, zprofileScript, 0o644);

	// Reset ZDOTDIR before sourcing so Oh My Zsh works correctly
	const zshrcPath = path.join(paths.ZSH_DIR, ".zshrc");
	const zshrcScript = `# Subsuperset zsh rc wrapper
${SUBSUPERSET_ENV_SAVE}
_subsuperset_home="\${SUBSUPERSET_ORIG_ZDOTDIR:-$HOME}"
export ZDOTDIR="$_subsuperset_home"
[[ -f "$_subsuperset_home/.zshrc" ]] && source "$_subsuperset_home/.zshrc"
${SUBSUPERSET_ENV_RESTORE}
${buildPathPrependFunction(paths.BIN_DIR)}
${buildZshPrecmdHook(paths.BIN_DIR)}
rehash 2>/dev/null || true
# Restore ZDOTDIR so our .zlogin runs after user's .zlogin
export ZDOTDIR=${quotedZshDir}
`;
	const wroteZshrc = writeFileIfChanged(zshrcPath, zshrcScript, 0o644);

	// .zlogin runs AFTER .zshrc in login shells. By restoring ZDOTDIR above,
	// zsh sources our .zlogin instead of the user's directly. We source the
	// user's .zlogin only for interactive shells, then re-assert Subsuperset's
	// PATH prepend after user startup hooks run.
	const zloginPath = path.join(paths.ZSH_DIR, ".zlogin");
	const zloginScript = `# Subsuperset zsh login wrapper
${SUBSUPERSET_ENV_SAVE}
_subsuperset_home="\${SUBSUPERSET_ORIG_ZDOTDIR:-$HOME}"
export ZDOTDIR="$_subsuperset_home"
if [[ -o interactive ]]; then
  [[ -f "$_subsuperset_home/.zlogin" ]] && source "$_subsuperset_home/.zlogin"
fi
${SUBSUPERSET_ENV_RESTORE}
${buildZshPrecmdHook(paths.BIN_DIR)}
${buildPathPrependFunction(paths.BIN_DIR)}
rehash 2>/dev/null || true
# One-shot shell-ready marker for preset command timing.
# Uses precmd so it fires AFTER direnv and other hooks complete,
# right before the first prompt is displayed.
_subsuperset_shell_ready() {
  precmd_functions=(\${precmd_functions:#_subsuperset_shell_ready})
  printf '\\033]777;subsuperset-shell-ready\\007'
}
# Keep our hook LAST so it fires after direnv and other precmd hooks complete.
precmd_functions=(\${precmd_functions[@]} _subsuperset_shell_ready)
export ZDOTDIR="$_subsuperset_home"
`;
	const wroteZlogin = writeFileIfChanged(zloginPath, zloginScript, 0o644);
	const changed = wroteZshenv || wroteZprofile || wroteZshrc || wroteZlogin;
	console.log(
		`[agent-setup] ${changed ? "Updated" : "Verified"} zsh wrapper files`,
	);
}

export function createBashWrapper(
	paths: ShellWrapperPaths = DEFAULT_PATHS,
): void {
	logModeDiagnostics("bash");

	const rcfilePath = path.join(paths.BASH_DIR, "rcfile");
	const script = `# Subsuperset bash rcfile wrapper

# Save Subsuperset env vars before sourcing user config
${SUBSUPERSET_ENV_SAVE}

# Source system profile
[[ -f /etc/profile ]] && source /etc/profile

# Source user's login profile
if [[ -f "$HOME/.bash_profile" ]]; then
  source "$HOME/.bash_profile"
elif [[ -f "$HOME/.bash_login" ]]; then
  source "$HOME/.bash_login"
elif [[ -f "$HOME/.profile" ]]; then
  source "$HOME/.profile"
fi

# Source bashrc if separate
[[ -f "$HOME/.bashrc" ]] && source "$HOME/.bashrc"

# Restore Subsuperset env vars that user config may have overridden
${SUBSUPERSET_ENV_RESTORE}

# Keep subsuperset bin first without duplicating entries
${buildPathPrependFunction(paths.BIN_DIR)}
hash -r 2>/dev/null || true
# Minimal prompt (path/env shown in toolbar) - emerald to match app theme
export PS1=$'\\[\\e[1;38;2;52;211;153m\\]❯\\[\\e[0m\\] '
# One-shot shell-ready marker for preset command timing.
# Uses PROMPT_COMMAND so it fires AFTER direnv and other hooks complete.
# Supports both scalar and array PROMPT_COMMAND (Bash 5.1+).
_subsuperset_shell_ready() {
  printf '\\033]777;subsuperset-shell-ready\\007'
  if [[ "$(declare -p PROMPT_COMMAND 2>/dev/null)" == "declare -a"* ]]; then
    local -a _new=()
    for _cmd in "\${PROMPT_COMMAND[@]}"; do
      [[ "$_cmd" != "_subsuperset_shell_ready" ]] && _new+=("$_cmd")
    done
    PROMPT_COMMAND=("\${_new[@]}")
  else
    PROMPT_COMMAND="\${_subsuperset_orig_prompt_cmd}"
    unset _subsuperset_orig_prompt_cmd
  fi
  unset -f _subsuperset_shell_ready
}
if [[ "$(declare -p PROMPT_COMMAND 2>/dev/null)" == "declare -a"* ]]; then
  PROMPT_COMMAND=("\${PROMPT_COMMAND[@]}" "_subsuperset_shell_ready")
else
  _subsuperset_orig_prompt_cmd="\${PROMPT_COMMAND}"
  if [[ -n "\${_subsuperset_orig_prompt_cmd}" ]]; then
    PROMPT_COMMAND="\${_subsuperset_orig_prompt_cmd};_subsuperset_shell_ready"
  else
    PROMPT_COMMAND="_subsuperset_shell_ready"
  fi
fi
`;
	const changed = writeFileIfChanged(rcfilePath, script, 0o644);
	console.log(`[agent-setup] ${changed ? "Updated" : "Verified"} bash wrapper`);
}

export function getShellEnv(
	shell: string,
	paths: ShellWrapperPaths = DEFAULT_PATHS,
): Record<string, string> {
	const shellName = getShellName(shell);
	if (shellName === "zsh") {
		return {
			SUBSUPERSET_ORIG_ZDOTDIR: process.env.ZDOTDIR || os.homedir(),
			ZDOTDIR: paths.ZSH_DIR,
		};
	}
	return {};
}

export function getShellArgs(
	shell: string,
	paths: ShellWrapperPaths = DEFAULT_PATHS,
): string[] {
	const shellName = getShellName(shell);
	logModeDiagnostics(shellName);
	if (shellName === "bash") {
		return ["--rcfile", path.join(paths.BASH_DIR, "rcfile")];
	}
	if (shellName === "fish") {
		// Use --init-command to prepend BIN_DIR to PATH after config is loaded.
		// Use fish list-aware checks to avoid duplicate PATH entries across nested shells.
		const escapedBinDir = escapeFishDoubleQuoted(paths.BIN_DIR);
		return [
			"-l",
			"--init-command",
			`set -l _subsuperset_bin "${escapedBinDir}"; contains -- "$_subsuperset_bin" $PATH; or set -gx PATH "$_subsuperset_bin" $PATH; function _subsuperset_shell_ready --on-event fish_prompt; printf '\\033]777;subsuperset-shell-ready\\007'; functions -e _subsuperset_shell_ready; end`,
		];
	}
	if (["zsh", "sh", "ksh"].includes(shellName)) {
		return ["-l"];
	}
	return [];
}

/**
 * Shell args for non-interactive command execution (`-c`) that sources
 * user profiles via wrappers. Falls back to login shell if wrappers
 * don't exist yet (e.g. before setupAgentHooks runs).
 *
 * Unlike getShellArgs (interactive), we must source profiles inline because:
 * - zsh skips .zshrc for non-interactive shells
 * - bash ignores --rcfile when -c is present
 * - managed binary prelude enforces wrapper paths for app-owned commands
 */
export function getCommandShellArgs(
	shell: string,
	command: string,
	paths: ShellWrapperPaths = DEFAULT_PATHS,
): string[] {
	const shellName = getShellName(shell);
	logModeDiagnostics(shellName);
	const zshRc = path.join(paths.ZSH_DIR, ".zshrc");
	const bashRcfile = path.join(paths.BASH_DIR, "rcfile");
	const commandWithManagedPrelude = `${buildManagedCommandPrelude(shellName, paths.BIN_DIR)}\n${command}`;
	if (shellName === "zsh" && fs.existsSync(zshRc)) {
		return [
			"-lc",
			`source ${quoteShellLiteral(zshRc)} &&\n${commandWithManagedPrelude}`,
		];
	}
	if (shellName === "bash" && fs.existsSync(bashRcfile)) {
		return [
			"-c",
			`source ${quoteShellLiteral(bashRcfile)} &&\n${commandWithManagedPrelude}`,
		];
	}
	return ["-lc", commandWithManagedPrelude];
}
