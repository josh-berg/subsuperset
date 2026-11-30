/** Formats a count compactly: 842 stays 842, 1200 becomes 1.2k, 10000 becomes 10k. */
export function formatCompactCount(count: number): string {
	if (count < 1000) return String(count);
	return `${(count / 1000).toFixed(1).replace(/\.0$/, "")}k`;
}
