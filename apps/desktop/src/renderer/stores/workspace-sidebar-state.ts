import { create } from "zustand";
import { devtools, persist } from "zustand/middleware";

export const DEFAULT_WORKSPACE_SIDEBAR_WIDTH = 280;
export const COLLAPSED_WORKSPACE_SIDEBAR_WIDTH = 52;
const MIN_WORKSPACE_SIDEBAR_WIDTH = 220;
export const MAX_WORKSPACE_SIDEBAR_WIDTH = 400;

export type SidebarTab = "projects" | "attention";

interface WorkspaceSidebarState {
	isOpen: boolean;
	width: number;
	lastExpandedWidth: number;
	// Use string[] instead of Set<string> for JSON serialization with Zustand persist
	collapsedProjectIds: string[];
	// Category section keys (e.g. "normal", "gitless", "feature") that are collapsed
	collapsedCategoryKeys: string[];
	isResizing: boolean;
	sidebarTab: SidebarTab;
	collapsedTicketIds: string[];
	/** Ticket whose name is being edited inline (ephemeral). */
	renamingTicketId: string | null;

	toggleOpen: () => void;
	setOpen: (open: boolean) => void;
	setWidth: (width: number) => void;
	setIsResizing: (isResizing: boolean) => void;
	setSidebarTab: (tab: SidebarTab) => void;
	toggleTicketCollapsed: (ticketId: string) => void;
	/** Collapse or expand many projects (repos) at once. */
	setProjectsCollapsed: (projectIds: string[], collapsed: boolean) => void;
	/** Collapse or expand many tickets at once. */
	setTicketsCollapsed: (ticketIds: string[], collapsed: boolean) => void;
	setRenamingTicketId: (ticketId: string | null) => void;
	toggleProjectCollapsed: (projectId: string) => void;
	isProjectCollapsed: (projectId: string) => boolean;
	toggleCategoryCollapsed: (categoryKey: string) => void;
	isCategoryCollapsed: (categoryKey: string) => boolean;
	toggleCollapsed: () => void;
	isCollapsed: () => boolean;
}

export const useWorkspaceSidebarStore = create<WorkspaceSidebarState>()(
	devtools(
		persist(
			(set, get) => ({
				isOpen: true,
				width: DEFAULT_WORKSPACE_SIDEBAR_WIDTH,
				lastExpandedWidth: DEFAULT_WORKSPACE_SIDEBAR_WIDTH,
				collapsedProjectIds: [],
				collapsedCategoryKeys: [],
				isResizing: false,
				sidebarTab: "projects",
				collapsedTicketIds: [],
				renamingTicketId: null,

				setProjectsCollapsed: (projectIds, collapsed) => {
					set((state) => {
						const rest = state.collapsedProjectIds.filter(
							(id) => !projectIds.includes(id),
						);
						return {
							collapsedProjectIds: collapsed ? [...rest, ...projectIds] : rest,
						};
					});
				},

				setTicketsCollapsed: (ticketIds, collapsed) => {
					set((state) => {
						const rest = state.collapsedTicketIds.filter(
							(id) => !ticketIds.includes(id),
						);
						return {
							collapsedTicketIds: collapsed ? [...rest, ...ticketIds] : rest,
						};
					});
				},

				toggleTicketCollapsed: (ticketId) => {
					set((state) => ({
						collapsedTicketIds: state.collapsedTicketIds.includes(ticketId)
							? state.collapsedTicketIds.filter((id) => id !== ticketId)
							: [...state.collapsedTicketIds, ticketId],
					}));
				},

				setRenamingTicketId: (ticketId) => {
					set({ renamingTicketId: ticketId });
				},

				setSidebarTab: (tab) => {
					set({ sidebarTab: tab });
				},

				toggleOpen: () => {
					const { isOpen, lastExpandedWidth } = get();
					if (isOpen) {
						set({ isOpen: false, width: 0 });
					} else {
						set({
							isOpen: true,
							width: lastExpandedWidth,
						});
					}
				},

				setOpen: (open) => {
					const { lastExpandedWidth } = get();
					set({
						isOpen: open,
						width: open ? lastExpandedWidth : 0,
					});
				},

				setWidth: (width) => {
					// Clamp to expanded range
					const clampedWidth = Math.max(
						MIN_WORKSPACE_SIDEBAR_WIDTH,
						Math.min(MAX_WORKSPACE_SIDEBAR_WIDTH, width),
					);

					set({
						width: clampedWidth,
						lastExpandedWidth: clampedWidth,
						isOpen: true,
					});
				},

				setIsResizing: (isResizing) => {
					set({ isResizing });
				},

				toggleProjectCollapsed: (projectId) => {
					set((state) => ({
						collapsedProjectIds: state.collapsedProjectIds.includes(projectId)
							? state.collapsedProjectIds.filter((id) => id !== projectId)
							: [...state.collapsedProjectIds, projectId],
					}));
				},

				isProjectCollapsed: (projectId) => {
					return get().collapsedProjectIds.includes(projectId);
				},

				toggleCategoryCollapsed: (categoryKey) => {
					set((state) => ({
						collapsedCategoryKeys: state.collapsedCategoryKeys.includes(
							categoryKey,
						)
							? state.collapsedCategoryKeys.filter((key) => key !== categoryKey)
							: [...state.collapsedCategoryKeys, categoryKey],
					}));
				},

				isCategoryCollapsed: (categoryKey) => {
					return get().collapsedCategoryKeys.includes(categoryKey);
				},

				toggleCollapsed: () => {
					const { width, lastExpandedWidth } = get();
					const isCurrentlyCollapsed =
						width === COLLAPSED_WORKSPACE_SIDEBAR_WIDTH;

					if (isCurrentlyCollapsed) {
						set({ width: lastExpandedWidth });
					} else {
						set({ width: COLLAPSED_WORKSPACE_SIDEBAR_WIDTH });
					}
				},

				isCollapsed: () => {
					return get().width === COLLAPSED_WORKSPACE_SIDEBAR_WIDTH;
				},
			}),
			{
				name: "workspace-sidebar-store",
				version: 3,
				// Exclude ephemeral state from persistence
				partialize: (state) => ({
					isOpen: state.isOpen,
					width: state.width,
					lastExpandedWidth: state.lastExpandedWidth,
					collapsedProjectIds: state.collapsedProjectIds,
					collapsedCategoryKeys: state.collapsedCategoryKeys,
					sidebarTab: state.sidebarTab,
					collapsedTicketIds: state.collapsedTicketIds,
					// isResizing intentionally excluded - ephemeral UI state
				}),
			},
		),
		{ name: "WorkspaceSidebarStore" },
	),
);
