import { useEffect, useMemo } from "react";
import { electronTrpc } from "renderer/lib/electron-trpc";
import { electronTrpcClient } from "renderer/lib/trpc-client";
import { useTabsStore } from "./store";
import { countWaitingWorkspaces } from "./utils/count-waiting-workspaces";

/**
 * Mirrors the number of workspaces with an agent waiting on the user
 * (permission request or finished-and-unreviewed) onto the OS dock badge.
 * Counts the same panes the sidebar indicators do, for workspaces that exist.
 */
export function useDockBadge() {
	const { data: workspaces } = electronTrpc.workspaces.getAll.useQuery();
	const liveWorkspaceIds = useMemo(
		() => (workspaces ? new Set(workspaces.map((w) => w.id)) : undefined),
		[workspaces],
	);

	const count = useTabsStore((state) =>
		countWaitingWorkspaces(state, liveWorkspaceIds),
	);

	useEffect(() => {
		void electronTrpcClient.notifications.setDockBadge
			.mutate({ count })
			.catch(() => {});
	}, [count]);
}
