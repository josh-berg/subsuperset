import { type ReactNode, useMemo } from "react";
import { electronTrpc } from "renderer/lib/electron-trpc";
import { SidebarGitDataContext } from "./SidebarGitDataContext";

/** How long a loaded status is considered fresh before a background refetch. */
const SIDEBAR_GIT_STALE_TIME_MS = 30_000;

interface SidebarGitDataProviderProps {
	/** Workspaces whose rows are currently on screen (expanded repos). */
	workspaceIds: string[];
	children: ReactNode;
}

/**
 * Loads sync, diff and pull-request summaries for every visible workspace in
 * one batched request and shares them with the rows below, so rows no longer
 * wait for a hover to show their git state. Keeps showing the previous data
 * while a changed id list (a repo expanded or collapsed) is loading.
 */
export function SidebarGitDataProvider({
	workspaceIds,
	children,
}: SidebarGitDataProviderProps) {
	const sortedIds = useMemo(() => [...workspaceIds].sort(), [workspaceIds]);

	const { data } = electronTrpc.workspaces.getSidebarStatusBatch.useQuery(
		{ workspaceIds: sortedIds },
		{
			enabled: sortedIds.length > 0,
			staleTime: SIDEBAR_GIT_STALE_TIME_MS,
			refetchOnWindowFocus: true,
			placeholderData: (previous) => previous,
		},
	);

	return (
		<SidebarGitDataContext.Provider value={data ?? null}>
			{children}
		</SidebarGitDataContext.Provider>
	);
}
