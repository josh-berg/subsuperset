export const DIFF_BLOCK_COUNT = 5;

/**
 * How many of the five diff blocks are green (additions) and red (deletions).
 *
 * Blocks are proportional to additions versus deletions. A side that has any
 * lines always gets at least one block, so a tiny change next to a huge one is
 * still visible, and the bar is all green only when there are no deletions.
 * With no changes at all both counts are zero (nothing should be drawn).
 */
export function computeDiffBlocks({
	additions,
	deletions,
}: {
	additions: number;
	deletions: number;
}): { green: number; red: number } {
	const total = additions + deletions;
	if (total <= 0) {
		return { green: 0, red: 0 };
	}

	let green = Math.round((DIFF_BLOCK_COUNT * additions) / total);
	if (additions > 0 && green === 0) green = 1;
	if (deletions > 0 && green === DIFF_BLOCK_COUNT) green = DIFF_BLOCK_COUNT - 1;

	return { green, red: DIFF_BLOCK_COUNT - green };
}
