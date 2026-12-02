const REQUEST_TTL_MS = 1000;

let requestedAt = 0;

/** Ask the sidebar to scroll the next active workspace into view (keyboard navigation). */
export function requestSidebarScrollToActive() {
	requestedAt = Date.now();
}

/** True once per request, if it is still fresh. */
export function consumeSidebarScrollRequest() {
	const isFresh = Date.now() - requestedAt < REQUEST_TTL_MS;
	requestedAt = 0;
	return isFresh;
}
