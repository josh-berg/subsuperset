import type { MosaicNode } from "react-mosaic-component";
import type { PaneStatus } from "../types";
import { extractPaneIdsFromLayout } from "../utils";

interface WaitingState {
	tabs: { workspaceId: string; layout: MosaicNode<string> }[];
	panes: Record<string, { status?: PaneStatus }>;
}

/**
 * Counts workspaces with an agent waiting on the user (permission request or
 * finished-and-unreviewed). Mirrors the sidebar's indicator: only panes
 * reachable from a tab layout count, and when `liveWorkspaceIds` is given,
 * workspaces that no longer exist are ignored. Otherwise orphaned panes could
 * keep the dock badge lit with nothing to clear it.
 */
export function countWaitingWorkspaces(
	state: WaitingState,
	liveWorkspaceIds?: ReadonlySet<string>,
): number {
	const waiting = new Set<string>();
	for (const tab of state.tabs) {
		if (waiting.has(tab.workspaceId)) continue;
		if (liveWorkspaceIds && !liveWorkspaceIds.has(tab.workspaceId)) continue;
		for (const paneId of extractPaneIdsFromLayout(tab.layout)) {
			const status = state.panes[paneId]?.status;
			if (status === "permission" || status === "review") {
				waiting.add(tab.workspaceId);
				break;
			}
		}
	}
	return waiting.size;
}
