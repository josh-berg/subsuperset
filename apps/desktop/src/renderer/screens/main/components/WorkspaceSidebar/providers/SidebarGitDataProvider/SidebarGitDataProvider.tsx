import { type ReactNode, useEffect, useMemo, useRef } from "react";
import { electronTrpc } from "renderer/lib/electron-trpc";
import { SidebarGitDataContext } from "./SidebarGitDataContext";

/** How long a loaded status is considered fresh before a background refetch. */
const SIDEBAR_GIT_STALE_TIME_MS = 30_000;

/**
 * Idle cadence for re-reading visible workspaces' pull-request status from
 * GitHub. A refresh also runs whenever the visible workspace set changes
 * (a workspace or ticket is created, a repo expands).
 */
const PR_REFRESH_INTERVAL_MS = 5 * 60_000;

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

	const utils = electronTrpc.useUtils();
	const refreshPrs =
		electronTrpc.workspaces.refreshGitHubStatusBatch.useMutation({
			onSuccess: ({ changedWorkspaceIds }) => {
				if (changedWorkspaceIds.length > 0) {
					utils.workspaces.getSidebarStatusBatch.invalidate();
				}
			},
		});
	const refreshRef = useRef(refreshPrs.mutate);
	refreshRef.current = refreshPrs.mutate;
	const isRefreshingRef = useRef(false);
	const idsKey = sortedIds.join(",");

	// Rows only read stored PR status, which otherwise updates for the open
	// workspace alone. Refresh every visible workspace so a PR opened outside
	// the app shows up without a restart, checking often only when the set of
	// workspaces changes and rarely while idle.
	// biome-ignore lint/correctness/useExhaustiveDependencies: idsKey stands in for sortedIds
	useEffect(() => {
		if (sortedIds.length === 0) return;
		const run = () => {
			if (document.visibilityState !== "visible") return;
			if (isRefreshingRef.current) return;
			isRefreshingRef.current = true;
			refreshRef.current(
				{ workspaceIds: sortedIds },
				{ onSettled: () => (isRefreshingRef.current = false) },
			);
		};
		run();
		const interval = setInterval(run, PR_REFRESH_INTERVAL_MS);
		return () => {
			clearInterval(interval);
		};
	}, [idsKey]);

	return (
		<SidebarGitDataContext.Provider value={data ?? null}>
			{children}
		</SidebarGitDataContext.Provider>
	);
}
