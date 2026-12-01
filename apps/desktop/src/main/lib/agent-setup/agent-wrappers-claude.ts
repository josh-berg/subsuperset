import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
	buildWrapperScript,
	createWrapper,
	isSubsupersetManagedHookCommand,
	writeFileIfChanged,
} from "./agent-wrappers-common";
import { getNotifyScriptPath, NOTIFY_SCRIPT_NAME } from "./notify-hook";

// ---------------------------------------------------------------------------
// Claude ~/.claude/settings.json direct merge (no wrapper needed)
// ---------------------------------------------------------------------------

interface ClaudeHookConfig {
	type: "command";
	command: string;
	timeout?: number;
	[key: string]: unknown;
}

interface ClaudeHookDefinition {
	matcher?: string;
	hooks?: ClaudeHookConfig[];
	[key: string]: unknown;
}

interface ClaudeSettingsJson {
	hooks?: Record<string, ClaudeHookDefinition[]>;
	[key: string]: unknown;
}

const CLAUDE_DYNAMIC_NOTIFY_RELATIVE_PATH = `hooks/${NOTIFY_SCRIPT_NAME}`;
const CLAUDE_DYNAMIC_NOTIFY_PATH_MARKER = `$SUBSUPERSET_HOME_DIR/${CLAUDE_DYNAMIC_NOTIFY_RELATIVE_PATH}`;

function isPlainObject(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Returns the shell command written into Claude's global hook config.
 * The notify path is resolved at runtime from SUBSUPERSET_HOME_DIR so one
 * shared ~/.claude/settings.json works for both dev and prod installs.
 */
export function getClaudeManagedHookCommand(): string {
	return `[ -n "$SUBSUPERSET_HOME_DIR" ] && [ -x "$SUBSUPERSET_HOME_DIR/${CLAUDE_DYNAMIC_NOTIFY_RELATIVE_PATH}" ] && "$SUBSUPERSET_HOME_DIR/${CLAUDE_DYNAMIC_NOTIFY_RELATIVE_PATH}" || true`;
}

function isManagedClaudeHookCommand(
	command: string | undefined,
	notifyScriptPath: string,
): boolean {
	return (
		command?.includes(notifyScriptPath) ||
		command?.includes(CLAUDE_DYNAMIC_NOTIFY_PATH_MARKER) ||
		isSubsupersetManagedHookCommand(command, NOTIFY_SCRIPT_NAME)
	);
}

function readExistingClaudeSettings(
	globalPath: string,
): ClaudeSettingsJson | null {
	if (!fs.existsSync(globalPath)) {
		return {};
	}

	try {
		const parsed = JSON.parse(fs.readFileSync(globalPath, "utf-8"));
		if (!isPlainObject(parsed)) {
			console.warn(
				"[agent-setup] Expected ~/.claude/settings.json to contain a JSON object; skipping Claude hook merge",
			);
			return null;
		}
		return parsed;
	} catch (error) {
		console.warn(
			"[agent-setup] Could not parse existing ~/.claude/settings.json; skipping Claude hook merge:",
			error,
		);
		return null;
	}
}

function removeManagedHooksFromDefinition(
	definition: ClaudeHookDefinition,
	isManagedCommand: (command: string | undefined) => boolean,
): ClaudeHookDefinition | null {
	if (!Array.isArray(definition.hooks)) {
		return definition;
	}

	const filteredHooks = definition.hooks.filter(
		(hook) => !isManagedCommand(hook.command),
	);

	if (filteredHooks.length === definition.hooks.length) {
		return definition;
	}

	if (filteredHooks.length === 0) {
		return null;
	}

	return {
		...definition,
		hooks: filteredHooks,
	};
}

/**
 * Returns the global Claude settings path used for native hook registration.
 */
export function getClaudeGlobalSettingsJsonPath(): string {
	return path.join(os.homedir(), ".claude", "settings.json");
}

/**
 * Reads existing ~/.claude/settings.json, merges our hook definitions
 * (identified by notify script path), and preserves any user-defined hooks
 * and all non-hook settings.
 *
 * Claude Code hook structure:
 *   { hooks: { EventName: [{ matcher?, hooks: [{ type, command }] }] } }
 */
export function getClaudeGlobalSettingsJsonContent(
	notifyScriptPath: string,
): string | null {
	const globalPath = getClaudeGlobalSettingsJsonPath();
	const existing = readExistingClaudeSettings(globalPath);
	if (!existing) return null;
	const managedHookCommand = getClaudeManagedHookCommand();

	if (!existing.hooks || typeof existing.hooks !== "object") {
		existing.hooks = {};
	}

	const managedEvents: Array<{
		eventName:
			| "UserPromptSubmit"
			| "Stop"
			| "PostToolUse"
			| "PostToolUseFailure"
			| "PermissionRequest";
		definition: ClaudeHookDefinition;
	}> = [
		{
			eventName: "UserPromptSubmit",
			definition: {
				hooks: [{ type: "command", command: managedHookCommand }],
			},
		},
		{
			eventName: "Stop",
			definition: {
				hooks: [{ type: "command", command: managedHookCommand }],
			},
		},
		{
			eventName: "PostToolUse",
			definition: {
				matcher: "*",
				hooks: [{ type: "command", command: managedHookCommand }],
			},
		},
		{
			eventName: "PostToolUseFailure",
			definition: {
				matcher: "*",
				hooks: [{ type: "command", command: managedHookCommand }],
			},
		},
		{
			eventName: "PermissionRequest",
			definition: {
				matcher: "*",
				hooks: [{ type: "command", command: managedHookCommand }],
			},
		},
	];

	for (const { eventName, definition } of managedEvents) {
		const current = existing.hooks[eventName];
		if (Array.isArray(current)) {
			const filtered = current.flatMap((def: ClaudeHookDefinition) => {
				const cleaned = removeManagedHooksFromDefinition(def, (command) =>
					isManagedClaudeHookCommand(command, notifyScriptPath),
				);
				return cleaned ? [cleaned] : [];
			});
			filtered.push(definition);
			existing.hooks[eventName] = filtered;
		} else {
			existing.hooks[eventName] = [definition];
		}
	}

	return JSON.stringify(existing, null, 2);
}

/**
 * Writes Subsuperset hook definitions directly into ~/.claude/settings.json.
 * This ensures hooks work regardless of whether the binary wrapper is in PATH.
 */
export function createClaudeSettingsJson(): void {
	const notifyScriptPath = getNotifyScriptPath();
	const globalPath = getClaudeGlobalSettingsJsonPath();
	const content = getClaudeGlobalSettingsJsonContent(notifyScriptPath);
	if (content === null) return;

	const dir = path.dirname(globalPath);
	fs.mkdirSync(dir, { recursive: true });
	const changed = writeFileIfChanged(globalPath, content, 0o644);
	console.log(
		`[agent-setup] ${changed ? "Updated" : "Verified"} Claude settings.json`,
	);
}

/**
 * Creates the Claude wrapper that forwards SUBSUPERSET_* env vars into the agent.
 */
export function createClaudeWrapper(): void {
	// Hooks are now written directly to ~/.claude/settings.json via
	// createClaudeSettingsJson(), so the wrapper is a plain pass-through.
	// We still create the wrapper so SUBSUPERSET_* env vars flow through
	// and the notify script can identify the Subsuperset terminal context.
	const script = buildWrapperScript("claude", `exec "$REAL_BIN" "$@"`);
	createWrapper("claude", script);
}
