import { PROJECT_COLOR_DEFAULT } from "shared/constants/project-colors";

/**
 * Converts a hex color (#rrggbb) to rgba with the specified alpha.
 */
export function hexToRgba(hex: string, alpha: number): string {
	const r = Number.parseInt(hex.slice(1, 3), 16);
	const g = Number.parseInt(hex.slice(3, 5), 16);
	const b = Number.parseInt(hex.slice(5, 7), 16);
	return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/**
 * Checks if a color value is a custom hex color (not the "default" value).
 */
export function isCustomColor(color: string): boolean {
	return color !== PROJECT_COLOR_DEFAULT && color.startsWith("#");
}

/**
 * Color of the vertical rail drawn beside a repo's worktrees. Custom project
 * colors are used at reduced opacity; projects on the default color fall back
 * to the neutral border token so the rail still reads in every theme.
 */
export function getRepoRailColor(projectColor: string): string {
	return isCustomColor(projectColor)
		? hexToRgba(projectColor, 0.55)
		: "var(--border)";
}
