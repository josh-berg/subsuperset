export type TicketPrState = "merged" | "open" | "draft" | "closed" | "none";

export interface TicketProgress {
	total: number;
	merged: number;
	open: number;
	draft: number;
	/** Members with no pull request yet (or a closed one). */
	none: number;
	/** Text such as "2 of 3 merged, 1 open". */
	summary: string;
}

/**
 * Rolls a ticket's members up into one progress strip and summary line.
 * Closed pull requests count as "none": they are not progress.
 */
export function summarizeTicketProgress(
	states: readonly TicketPrState[],
): TicketProgress {
	const count = (state: TicketPrState) =>
		states.filter((s) => s === state).length;
	const merged = count("merged");
	const open = count("open");
	const draft = count("draft");
	const total = states.length;
	const none = total - merged - open - draft;

	const parts: string[] = [`${merged} of ${total} merged`];
	if (open > 0) parts.push(`${open} open`);
	if (draft > 0) parts.push(`${draft} draft`);
	if (none > 0) parts.push(`${none} no PR`);

	return { total, merged, open, draft, none, summary: parts.join(", ") };
}
