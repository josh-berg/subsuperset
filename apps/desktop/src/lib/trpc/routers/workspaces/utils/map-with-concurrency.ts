/**
 * Runs `fn` over `items` with at most `limit` calls in flight at once and
 * returns the results in the same order as `items`. Used to keep batched git
 * work from spawning one process per workspace all at the same time.
 */
export async function mapWithConcurrency<TItem, TResult>({
	items,
	limit,
	fn,
}: {
	items: readonly TItem[];
	limit: number;
	fn: (item: TItem) => Promise<TResult>;
}): Promise<TResult[]> {
	const results = new Array<TResult>(items.length);
	let nextIndex = 0;

	async function worker(): Promise<void> {
		while (nextIndex < items.length) {
			const index = nextIndex;
			nextIndex += 1;
			results[index] = await fn(items[index] as TItem);
		}
	}

	const workerCount = Math.max(1, Math.min(limit, items.length));
	await Promise.all(Array.from({ length: workerCount }, () => worker()));
	return results;
}
