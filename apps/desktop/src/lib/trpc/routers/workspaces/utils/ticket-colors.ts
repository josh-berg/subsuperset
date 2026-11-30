/**
 * Ticket accent colors. Four hues that avoid the red, amber and green used for
 * agent and sync status so a ticket color is never mistaken for a state.
 */
export const TICKET_COLORS = [
	"#3b82f6", // blue
	"#8b5cf6", // violet
	"#ec4899", // pink
	"#06b6d4", // cyan
] as const;

/** Picks the palette color used by the fewest existing tickets (first on ties). */
export function pickTicketColor(existingColors: readonly string[]): string {
	let best: string = TICKET_COLORS[0];
	let bestCount = Number.POSITIVE_INFINITY;
	for (const color of TICKET_COLORS) {
		const count = existingColors.filter((c) => c === color).length;
		if (count < bestCount) {
			best = color;
			bestCount = count;
		}
	}
	return best;
}
