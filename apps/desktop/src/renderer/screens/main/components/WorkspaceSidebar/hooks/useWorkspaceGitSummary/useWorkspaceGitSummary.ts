import { useContext } from "react";
import {
	SidebarGitDataContext,
	type SidebarStatusEntry,
} from "../../providers/SidebarGitDataProvider";

/**
 * Git summary for one workspace from the sidebar's batched query.
 * Returns null while loading, for workspaces outside the loaded set, and for
 * workspaces with no git state (folders).
 */
export function useWorkspaceGitSummary(
	workspaceId: string | null | undefined,
): SidebarStatusEntry | null {
	const batch = useContext(SidebarGitDataContext);
	if (!batch || !workspaceId) return null;
	return batch[workspaceId] ?? null;
}
