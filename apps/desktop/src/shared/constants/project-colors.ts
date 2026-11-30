/** Special value representing "no custom color" - uses default gray border */
export const PROJECT_COLOR_DEFAULT = "default";

export const PROJECT_COLORS = [
	{ name: "Red", value: "#f87171" },
	{ name: "Rose", value: "#ff6b8a" },
	{ name: "Orange", value: "#fb923c" },
	{ name: "Amber", value: "#ffa726" },
	{ name: "Yellow", value: "#facc15" },
	{ name: "Lime", value: "#a3e635" },
	{ name: "Green", value: "#4ade80" },
	{ name: "Emerald", value: "#34d399" },
	{ name: "Teal", value: "#2dd4bf" },
	{ name: "Cyan", value: "#22d3ee" },
	{ name: "Sky", value: "#38bdf8" },
	{ name: "Blue", value: "#60a5fa" },
	{ name: "Indigo", value: "#818cf8" },
	{ name: "Violet", value: "#a78bfa" },
	{ name: "Purple", value: "#c084fc" },
	{ name: "Fuchsia", value: "#e879f9" },
	{ name: "Pink", value: "#f472b6" },
	{ name: "Brown", value: "#d97706" },
	{ name: "Slate", value: "#94a3b8" },
	{ name: "Zinc", value: "#b4b4bb" },
] as const;

export const PROJECT_CUSTOM_COLORS = PROJECT_COLORS;

export const PROJECT_COLOR_VALUES: string[] = PROJECT_COLORS.map(
	(color) => color.value,
);
