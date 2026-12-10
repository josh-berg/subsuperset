/**
 * Moves `draggedId` to the slot currently held by `targetId` (dragging down
 * lands after the target, dragging up lands before it). Returns the same
 * array when nothing changes.
 */
export function moveTicketMember(
	ids: string[],
	draggedId: string,
	targetId: string,
): string[] {
	const from = ids.indexOf(draggedId);
	const to = ids.indexOf(targetId);
	if (from === -1 || to === -1 || from === to) return ids;
	const next = [...ids];
	next.splice(from, 1);
	next.splice(to, 0, draggedId);
	return next;
}
