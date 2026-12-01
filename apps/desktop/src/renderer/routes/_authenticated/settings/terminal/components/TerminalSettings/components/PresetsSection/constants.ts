export type AutoApplyField = "applyOnWorkspaceCreated" | "applyOnNewTab";

export interface PresetTemplate {
	name: string;
	preset: {
		name: string;
		description: string;
		cwd: string;
		commands: string[];
	};
}

export const PRESET_TEMPLATES: PresetTemplate[] = [
	{
		name: "claude",
		preset: {
			name: "claude",
			description:
				"Anthropic's coding agent for reading code, editing files, and running terminal workflows.",
			cwd: "",
			commands: ["claude --dangerously-skip-permissions"],
		},
	},
];
