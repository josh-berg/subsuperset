import type { Theme } from "../types";

/**
 * Light theme - warm counterpart to the dark theme.
 * Panels are near-white, chrome (sidebar, tab strip) is a visibly darker warm gray,
 * and ANSI colors are darkened so they stay readable on a light background.
 */
export const lightTheme: Theme = {
	id: "light",
	name: "Light",
	author: "Subsuperset",
	type: "light",
	isBuiltIn: true,

	ui: {
		// Core - near-white panels
		background: "#fffefd",
		foreground: "#1c1817",
		card: "#f7f3ee",
		cardForeground: "#1c1817",
		popover: "#ffffff",
		popoverForeground: "#1c1817",

		primary: "#1c1817",
		primaryForeground: "#fffefd",

		secondary: "#efe8e0",
		secondaryForeground: "#1c1817",

		muted: "#efe8e0",
		mutedForeground: "#4f4944",

		accent: "#e8dfd5",
		accentForeground: "#1c1817",

		// Tertiary - chrome behind the panels
		tertiary: "#f1ebe4",
		tertiaryActive: "#e6ddd3",

		destructive: "#c6302a",
		destructiveForeground: "#ffffff",

		border: "#dcd2c8",
		input: "#dcd2c8",
		ring: "#8a807a",

		// Sidebar - darker than the panels
		sidebar: "#f1ebe4",
		sidebarForeground: "#1c1817",
		sidebarPrimary: "#c2552e",
		sidebarPrimaryForeground: "#ffffff",
		sidebarAccent: "#ddd2c6",
		sidebarAccentForeground: "#1c1817",
		sidebarBorder: "#dcd2c8",
		sidebarRing: "#8a807a",

		chart1: "#c2552e",
		chart2: "#2a7f55",
		chart3: "#a77a14",
		chart4: "#5b4bc4",
		chart5: "#c04848",

		// Search highlights
		highlightMatch: "rgba(255, 200, 40, 0.4)",
		highlightActive: "rgba(240, 130, 40, 0.6)",
	},

	terminal: {
		background: "#fffefd",
		foreground: "#1c1817",
		cursor: "#c2552e",
		cursorAccent: "#fffefd",
		selectionBackground: "rgba(194, 85, 46, 0.22)",

		// Standard ANSI colors - darkened for contrast on white
		black: "#1c1817",
		red: "#b3261e",
		green: "#1f7a3d",
		yellow: "#8a6100",
		blue: "#1f5fbf",
		magenta: "#8a3fb0",
		cyan: "#0f7482",
		white: "#6b6460",

		// Bright ANSI colors - still readable on a light background
		brightBlack: "#6b6460",
		brightRed: "#d1332b",
		brightGreen: "#2a8f4c",
		brightYellow: "#9a6e00",
		brightBlue: "#2f6fd6",
		brightMagenta: "#9d52c4",
		brightCyan: "#1a8a99",
		brightWhite: "#3a3330",
	},

	editor: {
		syntax: {
			comment: "#6b6460",
		},
	},
};
