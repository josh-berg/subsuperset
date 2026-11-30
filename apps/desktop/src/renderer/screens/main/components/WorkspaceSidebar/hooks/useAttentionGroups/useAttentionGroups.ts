import { useEffect, useMemo, useState } from "react";
import { useTabsStore } from "renderer/stores/tabs/store";
import { PROJECT_COLOR_DEFAULT } from "shared/constants/project-colors";
import {
	type AttentionGroups,
	type AttentionWorkspaceInfo,
	getAttentionGroups,
} from "../../utils/getAttentionGroups";

export interface AttentionAvatar {
	projectName: string;
	projectColor: string;
	iconUrl?: string | null;
	iconLetter?: string | null;
	hideImage?: boolean;
}

export interface SidebarGroupInput {
	project: {
		id: string;
		name: string;
		color: string;
		iconUrl?: string | null;
		iconLetter?: string | null;
		hideImage?: boolean | null;
	};
	workspaces: Array<{ id: string; name: string }>;
	sections?: Array<{ workspaces: Array<{ id: string; name: string }> }>;
	childProjects?: Array<{
		id: string;
		name: string;
		workspaceId: string | null;
		workspaceBranch: string;
	}>;
}

const TICK_MS = 30_000;

/**
 * Live agent attention state for the sidebar: which workspaces need input,
 * are ready for review, or are working, with time in state. Re-evaluated every
 * 30 seconds so the "waiting for" minutes stay fresh.
 */
export function useAttentionGroups(
	groups: readonly SidebarGroupInput[],
): AttentionGroups & {
	avatars: Map<string, AttentionAvatar>;
	workspaces: AttentionWorkspaceInfo[];
} {
	const panes = useTabsStore((s) => s.panes);
	const tabs = useTabsStore((s) => s.tabs);
	const [now, setNow] = useState(() => Date.now());

	useEffect(() => {
		const id = setInterval(() => setNow(Date.now()), TICK_MS);
		return () => clearInterval(id);
	}, []);

	const { workspaces, avatars } = useMemo(() => {
		const infos: AttentionWorkspaceInfo[] = [];
		const avatarMap = new Map<string, AttentionAvatar>();
		for (const group of groups) {
			const avatar: AttentionAvatar = {
				projectName: group.project.name,
				projectColor: group.project.color,
				iconUrl: group.project.iconUrl,
				iconLetter: group.project.iconLetter,
				hideImage: group.project.hideImage ?? undefined,
			};
			const members = [
				...group.workspaces,
				...(group.sections ?? []).flatMap((s) => s.workspaces),
			];
			for (const workspace of members) {
				infos.push({
					id: workspace.id,
					name: workspace.name,
					projectId: group.project.id,
					projectName: group.project.name,
				});
				avatarMap.set(workspace.id, avatar);
			}
			for (const child of group.childProjects ?? []) {
				if (!child.workspaceId) continue;
				infos.push({
					id: child.workspaceId,
					name: child.workspaceBranch || child.name,
					projectId: child.id,
					projectName: child.name,
				});
				avatarMap.set(child.workspaceId, {
					projectName: child.name,
					projectColor: PROJECT_COLOR_DEFAULT,
				});
			}
		}
		return { workspaces: infos, avatars: avatarMap };
	}, [groups]);

	const result = useMemo(
		() => getAttentionGroups({ panes, tabs, workspaces, now }),
		[panes, tabs, workspaces, now],
	);

	return { ...result, avatars, workspaces };
}
