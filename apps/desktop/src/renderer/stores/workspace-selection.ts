import { create } from "zustand";

interface WorkspaceSelectionState {
	selectedIds: Set<string>;
	/** Project of each selected workspace, so selections can span repos. */
	projectIdsById: Record<string, string>;
	/** The single project all selected workspaces share, or null when mixed or empty. */
	selectedProjectId: string | null;
	lastClickedId: string | null;
	/** Repo of the last plainly clicked row, used to seed ⌘-click selections. */
	lastClickedProjectId: string | null;
	select: (id: string, projectId: string) => void;
	toggle: (id: string, projectId: string) => void;
	/** Range selection stays within one repo (rows are ordered per repo). */
	selectRange: (ids: string[], projectId: string) => void;
	clearSelection: () => void;
}

function commonProjectId(
	projectIdsById: Record<string, string>,
): string | null {
	const projectIds = new Set(Object.values(projectIdsById));
	return projectIds.size === 1 ? ([...projectIds][0] ?? null) : null;
}

export const useWorkspaceSelectionStore = create<WorkspaceSelectionState>(
	(set) => ({
		selectedIds: new Set(),
		projectIdsById: {},
		selectedProjectId: null,
		lastClickedId: null,
		lastClickedProjectId: null,

		select: (id, projectId) =>
			set({
				selectedIds: new Set([id]),
				projectIdsById: { [id]: projectId },
				selectedProjectId: projectId,
				lastClickedId: id,
				lastClickedProjectId: projectId,
			}),

		toggle: (id, projectId) =>
			set((state) => {
				const next = new Set(state.selectedIds);
				const projectIdsById = { ...state.projectIdsById };
				// The row you are on counts as the first selected row, so
				// ⌘-clicking one more row gives a selection of two.
				if (
					next.size === 0 &&
					state.lastClickedId &&
					state.lastClickedProjectId &&
					state.lastClickedId !== id
				) {
					next.add(state.lastClickedId);
					projectIdsById[state.lastClickedId] = state.lastClickedProjectId;
				}
				if (next.has(id)) {
					next.delete(id);
					delete projectIdsById[id];
				} else {
					next.add(id);
					projectIdsById[id] = projectId;
				}
				return {
					selectedIds: next,
					projectIdsById,
					selectedProjectId: commonProjectId(projectIdsById),
					lastClickedId: next.size > 0 ? id : null,
					lastClickedProjectId: next.size > 0 ? projectId : null,
				};
			}),

		selectRange: (ids, projectId) =>
			set({
				selectedIds: new Set(ids),
				projectIdsById: Object.fromEntries(ids.map((id) => [id, projectId])),
				selectedProjectId: ids.length > 0 ? projectId : null,
				lastClickedId: ids[ids.length - 1] ?? null,
				lastClickedProjectId: ids.length > 0 ? projectId : null,
			}),

		clearSelection: () =>
			set({
				selectedIds: new Set(),
				projectIdsById: {},
				selectedProjectId: null,
				lastClickedId: null,
				lastClickedProjectId: null,
			}),
	}),
);
