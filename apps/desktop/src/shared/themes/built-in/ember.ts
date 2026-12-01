import type { Theme } from "../types";

/**
 * Dark theme - Warm dark theme inspired by the Figma start screen design
 * Features a warm, slightly reddish dark background (#151110)
 */
export const darkTheme: Theme = {
	id: "dark",
	name: "Dark",
	author: "Subsuperset",
	type: "dark",
	isBuiltIn: true,

	ui: {
		// Core - warm dark tones
		background: "#242020",
		foreground: "#f4f1ef",
		card: "#2f2927",
		cardForeground: "#f4f1ef",
		popover: "#352e2c",
		popoverForeground: "#f4f1ef",

		// Primary - light foreground for contrast
		primary: "#f4f1ef",
		primaryForeground: "#242020",

		// Secondary - warm grays
		secondary: "#423a36",
		secondaryForeground: "#f4f1ef",

		// Muted - subtle warm grays
		muted: "#423a36",
		mutedForeground: "#bdb7b3",

		// Accent - warm highlight
		accent: "#423a36",
		accentForeground: "#f4f1ef",

		// Tertiary - panel backgrounds
		tertiary: "#0a0807",
		tertiaryActive: "#2f2927",

		// Destructive - warm red
		destructive: "#e05555",
		destructiveForeground: "#ffcccc",

		// Borders - subtle warm gray
		border: "#554b46",
		input: "#554b46",
		ring: "#7a6f6a",

		// Sidebar - slightly lighter than background
		sidebar: "#0a0807",
		sidebarForeground: "#f4f1ef",
		sidebarPrimary: "#e07850",
		sidebarPrimaryForeground: "#0a0807",
		sidebarAccent: "#2f2927",
		sidebarAccentForeground: "#f4f1ef",
		sidebarBorder: "#423a36",
		sidebarRing: "#7a6f6a",

		// Charts - warm palette
		chart1: "#e07850",
		chart2: "#50a878",
		chart3: "#d4a84b",
		chart4: "#7b68ee",
		chart5: "#dc6b6b",

		// Search highlights - warm orange tint matching ember's accent
		highlightMatch: "rgba(224, 120, 80, 0.2)",
		highlightActive: "rgba(224, 120, 80, 0.5)",
	},

	terminal: {
		background: "#242020",
		foreground: "#f4f1ef",
		cursor: "#e07850",
		cursorAccent: "#242020",
		selectionBackground: "rgba(224, 120, 80, 0.25)",

		// Standard ANSI colors - warm tinted
		black: "#242020",
		red: "#dc6b6b",
		green: "#7ec699",
		yellow: "#e5c07b",
		blue: "#61afef",
		magenta: "#c678dd",
		cyan: "#56b6c2",
		white: "#f4f1ef",

		// Bright ANSI colors
		brightBlack: "#857b77",
		brightRed: "#e88888",
		brightGreen: "#98d1a8",
		brightYellow: "#ecd08f",
		brightBlue: "#7ec0f5",
		brightMagenta: "#d494e6",
		brightCyan: "#73c7d3",
		brightWhite: "#ffffff",
	},

	editor: {
		syntax: {
			comment: "#a39b97",
		},
	},
};
