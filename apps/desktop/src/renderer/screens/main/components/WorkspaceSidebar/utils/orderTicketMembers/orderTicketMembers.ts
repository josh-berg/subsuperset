/** Parses a ticket's stored member order; bad or missing data gives []. */
export function parseMemberOrder(raw: string | null | undefined): string[] {
	if (!raw) return [];
	try {
		const parsed: unknown = JSON.parse(raw);
		return Array.isArray(parsed)
			? parsed.filter((id): id is string => typeof id === "string")
			: [];
	} catch {
		return [];
	}
}

/**
 * Sorts members by the stored order. Members missing from the order (newly
 * added) keep their relative position and go after the ordered ones.
 */
export function orderTicketMembers<T extends { workspaceId: string }>(
	members: T[],
	order: string[],
): T[] {
	if (order.length === 0) return members;
	const rank = new Map(order.map((id, index) => [id, index]));
	const fallback = order.length;
	return members
		.map((member, index) => ({ member, index }))
		.sort(
			(a, b) =>
				(rank.get(a.member.workspaceId) ?? fallback) -
					(rank.get(b.member.workspaceId) ?? fallback) || a.index - b.index,
		)
		.map(({ member }) => member);
}
