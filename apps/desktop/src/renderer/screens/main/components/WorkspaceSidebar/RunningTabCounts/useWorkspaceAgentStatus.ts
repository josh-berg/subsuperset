import { useTabsStore } from "renderer/stores/tabs/store";
import {
	type ActivePaneStatus,
	getHighestPriorityStatus,
} from "shared/tabs-types";

/**
 * Most urgent agent status (permission, then working, then review) across every
 * pane in the given workspaces, or null when none is active.
 */
export function useWorkspaceAgentStatus(
	workspaceIds: string[],
): ActivePaneStatus | null {
	return useTabsStore((state) => {
		const ids = new Set(workspaceIds);
		const tabIds = new Set(
			state.tabs.filter((t) => ids.has(t.workspaceId)).map((t) => t.id),
		);
		return getHighestPriorityStatus(
			Object.values(state.panes)
				.filter((pane) => tabIds.has(pane.tabId))
				.map((pane) => pane.status),
		);
	});
}
