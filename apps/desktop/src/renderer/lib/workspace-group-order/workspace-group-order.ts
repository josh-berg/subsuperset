interface GroupLike {
	project: { isGitless?: boolean | null; isFeatureProject?: boolean | null };
}

export type WorkspaceGroupCategory = "feature" | "normal" | "gitless";

/** Order the sidebar shows categories in: Projects, then Repos, then Folders. */
export const WORKSPACE_GROUP_CATEGORY_ORDER: readonly WorkspaceGroupCategory[] =
	["feature", "normal", "gitless"];

export function getGroupCategory(group: GroupLike): WorkspaceGroupCategory {
	if (group.project.isFeatureProject) return "feature";
	if (group.project.isGitless) return "gitless";
	return "normal";
}

/**
 * Returns groups in the order the sidebar displays them (by category, keeping
 * each category's own order). Keyboard shortcuts and the numbered hints on rows
 * both use this order so they always agree with what is on screen.
 */
export function orderGroupsByCategory<T extends GroupLike>(
	groups: readonly T[],
): T[] {
	return WORKSPACE_GROUP_CATEGORY_ORDER.flatMap((category) =>
		groups.filter((group) => getGroupCategory(group) === category),
	);
}
