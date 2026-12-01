import { afterEach, beforeEach, describe, expect, it, mock } from "bun:test";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import * as realOs from "node:os";
import path from "node:path";

const TEST_ROOT = path.join(
	realOs.tmpdir(),
	`subsuperset-agent-wrappers-${process.pid}-${Date.now()}`,
);
const TEST_BIN_DIR = path.join(TEST_ROOT, "subsuperset", "bin");
const TEST_HOOKS_DIR = path.join(TEST_ROOT, "subsuperset", "hooks");
const TEST_ZSH_DIR = path.join(TEST_ROOT, "subsuperset", "zsh");
const TEST_BASH_DIR = path.join(TEST_ROOT, "subsuperset", "bash");
let mockedHomeDir = path.join(TEST_ROOT, "home");

mock.module("shared/env.shared", () => ({
	env: {
		DESKTOP_NOTIFICATIONS_PORT: 7777,
	},
	getWorkspaceName: () => undefined,
}));

mock.module("./notify-hook", () => ({
	NOTIFY_SCRIPT_NAME: "notify.sh",
	NOTIFY_SCRIPT_MARKER: "# Subsuperset agent notification hook",
	getNotifyScriptPath: () => path.join(TEST_HOOKS_DIR, "notify.sh"),
	getNotifyScriptContent: () => "#!/bin/bash\nexit 0\n",
	createNotifyScript: () => {},
}));

mock.module("./paths", () => ({
	BIN_DIR: TEST_BIN_DIR,
	HOOKS_DIR: TEST_HOOKS_DIR,
	ZSH_DIR: TEST_ZSH_DIR,
	BASH_DIR: TEST_BASH_DIR,
}));

mock.module("node:os", () => ({
	...realOs,
	homedir: () => mockedHomeDir,
	default: {
		...realOs,
		homedir: () => mockedHomeDir,
	},
}));

const {
	createClaudeSettingsJson,
	getClaudeGlobalSettingsJsonContent,
	getClaudeManagedHookCommand,
} = await import("./agent-wrappers");

const managedClaudeHookCommand = getClaudeManagedHookCommand();

describe("agent-wrappers claude settings.json", () => {
	beforeEach(() => {
		mockedHomeDir = path.join(TEST_ROOT, "home");
		mkdirSync(TEST_BIN_DIR, { recursive: true });
		mkdirSync(TEST_HOOKS_DIR, { recursive: true });
	});

	afterEach(() => {
		rmSync(TEST_ROOT, { recursive: true, force: true });
	});

	it("creates Claude settings.json with hooks when no file exists", () => {
		const notifyPath = "/tmp/.subsuperset/hooks/notify.sh";
		const content = getClaudeGlobalSettingsJsonContent(notifyPath);
		expect(content).not.toBeNull();
		if (content === null) throw new Error("Expected content");

		const parsed = JSON.parse(content) as {
			hooks: Record<
				string,
				Array<{
					matcher?: string;
					hooks: Array<{ type: string; command: string }>;
				}>
			>;
		};

		const managedEvents = [
			"UserPromptSubmit",
			"Stop",
			"PostToolUse",
			"PostToolUseFailure",
			"PermissionRequest",
		] as const;

		for (const eventName of managedEvents) {
			const hooks = parsed.hooks[eventName];
			expect(Array.isArray(hooks)).toBe(true);
			expect(
				hooks.some((def) =>
					def.hooks.some((hook) => hook.command === managedClaudeHookCommand),
				),
			).toBe(true);
		}

		expect(parsed.hooks.PostToolUse.some((def) => def.matcher === "*")).toBe(
			true,
		);
	});

	it("preserves user hooks and non-hook settings when merging", () => {
		const claudeSettingsPath = path.join(
			mockedHomeDir,
			".claude",
			"settings.json",
		);
		mkdirSync(path.dirname(claudeSettingsPath), { recursive: true });
		writeFileSync(
			claudeSettingsPath,
			JSON.stringify(
				{
					permissions: { allow: ["Bash(*)", "Read"] },
					hooks: {
						UserPromptSubmit: [
							{
								hooks: [{ type: "command", command: "/opt/my-custom-hook.sh" }],
							},
						],
					},
				},
				null,
				2,
			),
		);

		const notifyPath = "/tmp/.subsuperset/hooks/notify.sh";
		const content = getClaudeGlobalSettingsJsonContent(notifyPath);
		expect(content).not.toBeNull();
		if (content === null) throw new Error("Expected content");

		const parsed = JSON.parse(content);

		// Preserves non-hook settings
		expect(parsed.permissions).toEqual({ allow: ["Bash(*)", "Read"] });

		// Preserves user hook
		expect(
			parsed.hooks.UserPromptSubmit.some(
				(def: { hooks: Array<{ command: string }> }) =>
					def.hooks.some(
						(hook: { command: string }) =>
							hook.command === "/opt/my-custom-hook.sh",
					),
			),
		).toBe(true);

		// Adds managed hook
		expect(
			parsed.hooks.UserPromptSubmit.some(
				(def: { hooks: Array<{ command: string }> }) =>
					def.hooks.some(
						(hook: { command: string }) =>
							hook.command === managedClaudeHookCommand,
					),
			),
		).toBe(true);
	});

	it("replaces stale Claude hook commands from old subsuperset paths", () => {
		const claudeSettingsPath = path.join(
			mockedHomeDir,
			".claude",
			"settings.json",
		);
		const staleHookPath = "/tmp/.subsuperset-old/hooks/notify.sh";
		const currentHookPath = "/tmp/.subsuperset-new/hooks/notify.sh";

		mkdirSync(path.dirname(claudeSettingsPath), { recursive: true });
		writeFileSync(
			claudeSettingsPath,
			JSON.stringify(
				{
					hooks: {
						UserPromptSubmit: [
							{
								hooks: [
									{ type: "command", command: staleHookPath },
									{ type: "command", command: "/opt/custom-prompt.sh" },
								],
							},
						],
						Stop: [
							{
								hooks: [{ type: "command", command: staleHookPath }],
							},
						],
						PostToolUse: [
							{
								matcher: "*",
								hooks: [{ type: "command", command: staleHookPath }],
							},
						],
					},
				},
				null,
				2,
			),
		);

		const content = getClaudeGlobalSettingsJsonContent(currentHookPath);
		expect(content).not.toBeNull();
		if (content === null) throw new Error("Expected content");

		// Second run should be idempotent
		writeFileSync(claudeSettingsPath, content);
		const content2 = getClaudeGlobalSettingsJsonContent(currentHookPath);
		expect(content2).not.toBeNull();

		const parsed = JSON.parse(content) as {
			hooks: Record<
				string,
				Array<{
					matcher?: string;
					hooks: Array<{ type: string; command: string }>;
				}>
			>;
		};

		// Stale hooks removed, current hooks present
		for (const eventName of [
			"UserPromptSubmit",
			"Stop",
			"PostToolUse",
		] as const) {
			const hooks = parsed.hooks[eventName];
			expect(Array.isArray(hooks)).toBe(true);
			expect(
				hooks.some((def) =>
					def.hooks.some((hook) => hook.command === managedClaudeHookCommand),
				),
			).toBe(true);
			expect(
				hooks.some((def) =>
					def.hooks.some((hook) => hook.command.includes(staleHookPath)),
				),
			).toBe(false);
		}

		// Custom hook preserved
		expect(
			parsed.hooks.UserPromptSubmit.some((def) =>
				def.hooks.some((hook) => hook.command === "/opt/custom-prompt.sh"),
			),
		).toBe(true);

		// Idempotent
		expect(content2).not.toBeNull();
		expect(JSON.parse(content2 as string)).toEqual(JSON.parse(content));
	});

	it("skips Claude settings writes when existing JSON is invalid", () => {
		const claudeSettingsPath = path.join(
			mockedHomeDir,
			".claude",
			"settings.json",
		);
		const invalidJson = "{not-json";

		mkdirSync(path.dirname(claudeSettingsPath), { recursive: true });
		writeFileSync(claudeSettingsPath, invalidJson);

		expect(
			getClaudeGlobalSettingsJsonContent("/tmp/.subsuperset/hooks/notify.sh"),
		).toBeNull();

		createClaudeSettingsJson();

		// Should not have overwritten the file
		expect(readFileSync(claudeSettingsPath, "utf-8")).toBe(invalidJson);
	});

	it("skips Claude settings writes when existing JSON is not an object", () => {
		const claudeSettingsPath = path.join(
			mockedHomeDir,
			".claude",
			"settings.json",
		);

		mkdirSync(path.dirname(claudeSettingsPath), { recursive: true });
		writeFileSync(claudeSettingsPath, JSON.stringify("not-an-object"));

		expect(
			getClaudeGlobalSettingsJsonContent("/tmp/.subsuperset/hooks/notify.sh"),
		).toBeNull();
	});
});
