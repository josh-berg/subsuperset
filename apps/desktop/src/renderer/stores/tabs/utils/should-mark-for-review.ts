interface ShouldMarkForReviewInput {
	viewingWorkspaceId: string | null | undefined;
	paneWorkspaceId: string;
	paneTabId: string | undefined;
	activeTabId: string | null | undefined;
	windowFocused: boolean;
}

/**
 * A finished agent needs review unless the user is demonstrably looking at it:
 * the window is focused, on that workspace, on that pane's tab. Without the
 * focus check, a completion in a backgrounded window is silently swallowed.
 */
export function shouldMarkForReview({
	viewingWorkspaceId,
	paneWorkspaceId,
	paneTabId,
	activeTabId,
	windowFocused,
}: ShouldMarkForReviewInput): boolean {
	const isBeingViewed =
		windowFocused &&
		viewingWorkspaceId === paneWorkspaceId &&
		paneTabId === activeTabId;
	return !isBeingViewed;
}
