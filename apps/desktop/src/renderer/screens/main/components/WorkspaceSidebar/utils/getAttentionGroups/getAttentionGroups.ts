import type { Pane, PaneStatus } from "shared/tabs-types";

export type AttentionStatus = Exclude<PaneStatus, "idle">;

/** Display order of the Attention tab groups, most urgent first. */
export const ATTENTION_STATUS_ORDER: readonly AttentionStatus[] = [
	"permission",
	"review",
	"working",
];

const STATUS_RANK: Record<PaneStatus, number> = {
	idle: 0,
	working: 1,
	review: 2,
	permission: 3,
};

export interface AttentionWorkspaceInfo {
	id: string;
	name: string;
	projectId: string;
	projectName: string;
}

export interface AttentionItem extends AttentionWorkspaceInfo {
	/** Number of terminals running an agent in this workspace (minimum 1). */
	sessionCount: number;
	/** Whole minutes spent in this status, or null when unknown. */
	minutesInState: number | null;
}

export interface AttentionGroup {
	status: AttentionStatus;
	items: AttentionItem[];
}

export interface AttentionGroups {
	groups: AttentionGroup[];
	/** Workspaces with no live agent status; hidden from the Attention tab. */
	idleCount: number;
	permissionCount: number;
	reviewCount: number;
}

interface PaneLike
	extends Pick<
		Pane,
		"tabId" | "status" | "statusChangedAt" | "runningClaude"
	> {}

/**
 * Groups workspaces by their most urgent live agent status.
 *
 * A workspace lands in the group of its highest-priority pane status
 * (permission, then review, then working). Idle workspaces are excluded and
 * counted. Within a group the workspace that has waited longest comes first;
 * workspaces with an unknown start time go last.
 */
export function getAttentionGroups({
	panes,
	tabs,
	workspaces,
	now,
}: {
	panes: Record<string, PaneLike>;
	tabs: ReadonlyArray<{ id: string; workspaceId: string }>;
	workspaces: readonly AttentionWorkspaceInfo[];
	now: number;
}): AttentionGroups {
	const workspaceIdByTabId = new Map(tabs.map((t) => [t.id, t.workspaceId]));

	const byWorkspace = new Map<
		string,
		{ status: PaneStatus; since: number | null; sessions: number }
	>();

	for (const pane of Object.values(panes)) {
		const workspaceId = workspaceIdByTabId.get(pane.tabId);
		if (!workspaceId) continue;
		const entry = byWorkspace.get(workspaceId) ?? {
			status: "idle" as PaneStatus,
			since: null,
			sessions: 0,
		};
		if (pane.runningClaude) entry.sessions += 1;

		const status = pane.status ?? "idle";
		if (STATUS_RANK[status] > STATUS_RANK[entry.status]) {
			entry.status = status;
			entry.since = pane.statusChangedAt ?? null;
		} else if (status === entry.status && status !== "idle") {
			// Several panes in the same state: report the one waiting longest.
			const changedAt = pane.statusChangedAt ?? null;
			if (
				changedAt !== null &&
				(entry.since === null || changedAt < entry.since)
			) {
				entry.since = changedAt;
			}
		}
		byWorkspace.set(workspaceId, entry);
	}

	const buckets = new Map<AttentionStatus, AttentionItem[]>(
		ATTENTION_STATUS_ORDER.map((status) => [status, []]),
	);
	let idleCount = 0;

	for (const workspace of workspaces) {
		const entry = byWorkspace.get(workspace.id);
		if (!entry || entry.status === "idle") {
			idleCount += 1;
			continue;
		}
		buckets.get(entry.status as AttentionStatus)?.push({
			...workspace,
			sessionCount: Math.max(1, entry.sessions),
			minutesInState:
				entry.since === null
					? null
					: Math.max(0, Math.floor((now - entry.since) / 60_000)),
		});
	}

	const groups: AttentionGroup[] = [];
	for (const status of ATTENTION_STATUS_ORDER) {
		const items = buckets.get(status) ?? [];
		if (items.length === 0) continue;
		items.sort((a, b) => {
			if (a.minutesInState === null && b.minutesInState === null) return 0;
			if (a.minutesInState === null) return 1;
			if (b.minutesInState === null) return -1;
			return b.minutesInState - a.minutesInState;
		});
		groups.push({ status, items });
	}

	const count = (status: AttentionStatus) =>
		groups.find((g) => g.status === status)?.items.length ?? 0;

	return {
		groups,
		idleCount,
		permissionCount: count("permission"),
		reviewCount: count("review"),
	};
}
