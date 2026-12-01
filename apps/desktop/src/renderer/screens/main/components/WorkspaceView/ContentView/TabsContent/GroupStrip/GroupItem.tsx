import { Button } from "@subsuperset/ui/button";
import {
	ContextMenu,
	ContextMenuContent,
	ContextMenuItem,
	ContextMenuSeparator,
	ContextMenuTrigger,
} from "@subsuperset/ui/context-menu";
import {
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from "@subsuperset/ui/tooltip";
import { cn } from "@subsuperset/ui/utils";
import { GitCompare, SquareTerminal } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useDrag, useDrop } from "react-dnd";
import { getEmptyImage } from "react-dnd-html5-backend";
import { HiMiniCheck, HiMiniXMark } from "react-icons/hi2";
import { LuEyeOff, LuPencil } from "react-icons/lu";
import type { MosaicBranch } from "react-mosaic-component";
import { MosaicDragType } from "react-mosaic-component";
import claudeIcon from "renderer/assets/app-icons/preset-icons/claude.svg";
import { StatusIndicator } from "renderer/screens/main/components/StatusIndicator";
import { RenameInput } from "renderer/screens/main/components/WorkspaceSidebar/RenameInput";
import { useDragPaneStore } from "renderer/stores/drag-pane-store";
import { requestPaneClose } from "renderer/stores/editor-state/editorCoordinator";
import { useInlineCloseConfirmStore } from "renderer/stores/inline-close-confirm";
import { useTabsStore } from "renderer/stores/tabs/store";
import type {
	MosaicDropPosition,
	PaneStatus,
	Tab,
} from "renderer/stores/tabs/types";
import {
	extractPaneIdsFromLayout,
	getTabDisplayName,
	resolveActiveTabIdForWorkspace,
} from "renderer/stores/tabs/utils";
import { MOSAIC_ID } from "../TabView";
import { GroupPanePill } from "./components/GroupPanePill";

const TAB_DRAG_NO_MATCH_ID = "__tab-drag-no-match__";

interface TabDragItem {
	mosaicId: string;
	hideTimer: number;
	tabId: string;
	index: number;
	isTabDrag: true;
}

interface GroupItemProps {
	tab: Tab;
	index: number;
	isActive: boolean;
	status: PaneStatus | null;
	onSelect: () => void;
	onClose: () => void;
	onRename: (newName: string) => void;
	onMarkAsUnread: () => void;
	onPaneDrop?: (paneId: string) => void;
	onReorder?: (fromIndex: number, toIndex: number) => void;
}

export function GroupItem({
	tab,
	index,
	isActive,
	status,
	onSelect,
	onClose,
	onRename,
	onMarkAsUnread,
	onPaneDrop,
	onReorder,
}: GroupItemProps) {
	const displayName = getTabDisplayName(tab);
	const tabIcon = useTabsStore((s) => {
		const tabPanes = Object.values(s.panes).filter((p) => p.tabId === tab.id);
		const hasClaudeTerminal = tabPanes.some(
			(p) => p.type === "terminal" && p.runningClaude,
		);
		if (hasClaudeTerminal) return "claude" as const;
		const hasTerminal = tabPanes.some((p) => p.type === "terminal");
		if (hasTerminal) return "terminal" as const;
		const hasDiff = tabPanes.some(
			(p) => p.type === "file-viewer" && p.fileViewer?.viewMode === "diff",
		);
		if (hasDiff) return "diff" as const;
		return null;
	});
	const allPanes = useTabsStore((s) => s.panes);
	const focusedPaneId = useTabsStore((s) => s.focusedPaneIds[tab.id]);
	const setFocusedPane = useTabsStore((s) => s.setFocusedPane);
	const movePaneToNewTab = useTabsStore((s) => s.movePaneToNewTab);
	const groupPanes = useMemo(
		() =>
			extractPaneIdsFromLayout(tab.layout)
				.map((id) => allPanes[id])
				.filter((p) => p !== undefined),
		[tab.layout, allPanes],
	);
	const isConfirmingClose = useInlineCloseConfirmStore(
		(s) => s.pendingTabId === tab.id,
	);
	const settleClose = useInlineCloseConfirmStore((s) => s.settle);
	useEffect(() => {
		if (!isConfirmingClose) return;
		const timer = setTimeout(() => settleClose(false), 5000);
		return () => clearTimeout(timer);
	}, [isConfirmingClose, settleClose]);
	const [isEditing, setIsEditing] = useState(false);
	const [editValue, setEditValue] = useState("");
	const activeTabId = useTabsStore((s) =>
		resolveActiveTabIdForWorkspace({
			workspaceId: tab.workspaceId,
			tabs: s.tabs,
			activeTabIds: s.activeTabIds,
			tabHistoryStacks: s.tabHistoryStacks,
		}),
	);

	// Use MosaicDragType.WINDOW so Mosaic's built-in drop targets (blue split indicators) activate
	const [{ isDragging }, drag, preview] = useDrag<
		TabDragItem,
		{ path?: MosaicBranch[]; position?: string; handled?: true },
		{ isDragging: boolean }
	>(() => {
		// Only show Mosaic split indicators when dragging onto a different (active) tab
		const canDropOntoActiveTab = activeTabId != null && activeTabId !== tab.id;
		return {
			type: MosaicDragType.WINDOW,
			item: {
				mosaicId: canDropOntoActiveTab ? MOSAIC_ID : TAB_DRAG_NO_MATCH_ID,
				hideTimer: 0,
				tabId: tab.id,
				index,
				isTabDrag: true,
			},
			end: (item, monitor) => {
				const dropResult = monitor.getDropResult();
				if (!dropResult?.position || !dropResult?.path) return;

				const state = useTabsStore.getState();
				const sourceTab = state.tabs.find((t) => t.id === item.tabId);
				if (!sourceTab) return;
				const freshActiveTabId = resolveActiveTabIdForWorkspace({
					workspaceId: sourceTab.workspaceId,
					tabs: state.tabs,
					activeTabIds: state.activeTabIds,
					tabHistoryStacks: state.tabHistoryStacks,
				});
				if (!freshActiveTabId || freshActiveTabId === item.tabId) return;

				state.mergeTabIntoTab(
					item.tabId,
					freshActiveTabId,
					dropResult.path as MosaicBranch[],
					dropResult.position as MosaicDropPosition,
				);
			},
			collect: (monitor) => ({
				isDragging: monitor.isDragging(),
			}),
		};
	}, [tab.id, index, activeTabId]);

	// Hide the default browser drag preview to prevent snap-back animation
	useEffect(() => {
		preview(getEmptyImage(), { captureDraggingState: true });
	}, [preview]);

	// Drop target for pane drops AND tab reordering
	const [{ isOver, canDrop }, drop] = useDrop<
		TabDragItem,
		{ handled: true },
		{ isOver: boolean; canDrop: boolean }
	>(
		() => ({
			accept: MosaicDragType.WINDOW,
			canDrop: (item) => {
				if (item.isTabDrag) {
					// Tab reordering - can drop on any other tab
					return item.tabId !== tab.id;
				}
				// Pane drop from Mosaic
				const { draggingPaneId, draggingSourceTabId } =
					useDragPaneStore.getState();
				return (
					!!draggingPaneId &&
					!!draggingSourceTabId &&
					draggingSourceTabId !== tab.id
				);
			},
			hover: (item) => {
				if (
					item.isTabDrag &&
					item.index !== undefined &&
					item.index !== index
				) {
					onReorder?.(item.index, index);
					item.index = index;
				}
			},
			drop: (item) => {
				if (item.isTabDrag) {
					// Tab reorder is handled in hover
					return { handled: true };
				}
				// Pane drop
				const { draggingPaneId, draggingSourceTabId, clearDragging } =
					useDragPaneStore.getState();
				if (
					draggingPaneId &&
					draggingSourceTabId &&
					draggingSourceTabId !== tab.id
				) {
					onPaneDrop?.(draggingPaneId);
				}
				clearDragging();
				return { handled: true };
			},
			collect: (monitor) => ({
				isOver: monitor.isOver(),
				canDrop: monitor.canDrop(),
			}),
		}),
		[onPaneDrop, onReorder, tab.id, index],
	);

	const tabStyles = cn(
		"flex items-center gap-2 rounded-lg transition-all w-full shrink-0 pl-3 pr-8 h-full",
		isActive
			? "text-foreground bg-accent/60"
			: "text-muted-foreground/70 hover:text-muted-foreground hover:bg-accent/40",
	);

	const startEditing = () => {
		setEditValue(displayName);
		setIsEditing(true);
	};

	const handleSave = () => {
		const trimmedValue = editValue.trim();
		if (trimmedValue && trimmedValue !== displayName) {
			onRename(trimmedValue);
		}
		setIsEditing(false);
	};

	if (groupPanes.length > 1) {
		return (
			<div
				ref={(node) => {
					drag(drop(node));
				}}
				className={cn(
					"flex h-full w-full shrink-0 items-stretch gap-0.5 rounded-lg border p-0.5 transition-colors",
					isActive
						? "border-border bg-accent/30"
						: "border-border/50 bg-accent/10",
					isOver && canDrop && "bg-primary/5",
					isDragging && "opacity-50",
				)}
				style={{ cursor: isDragging ? "grabbing" : undefined }}
			>
				{groupPanes.map((pane) => (
					<GroupPanePill
						key={pane.id}
						pane={pane}
						isFocused={focusedPaneId === pane.id}
						isGroupActive={isActive}
						onSelect={() => {
							onSelect();
							setFocusedPane(tab.id, pane.id);
						}}
						onClose={() => requestPaneClose(pane.id)}
						onMoveToOwnTab={() => movePaneToNewTab(pane.id)}
					/>
				))}
			</div>
		);
	}

	return (
		<ContextMenu>
			<ContextMenuTrigger asChild>
				<div
					ref={(node) => {
						drag(drop(node));
					}}
					className={cn(
						"group relative flex items-center shrink-0 h-full",
						isOver && canDrop && "bg-primary/5",
						isDragging && "opacity-50 text-muted-foreground/50",
					)}
					style={{ cursor: isDragging ? "grabbing" : undefined }}
				>
					{isEditing ? (
						<div className="flex h-full w-full shrink-0 items-center px-2">
							<RenameInput
								value={editValue}
								onChange={setEditValue}
								onSubmit={handleSave}
								onCancel={() => setIsEditing(false)}
								maxLength={64}
								className="text-sm w-full min-w-0 px-1 py-0.5 rounded border border-border bg-background text-foreground outline-none focus:ring-1 focus:ring-ring"
							/>
						</div>
					) : isConfirmingClose ? (
						<>
							<div
								role="alertdialog"
								aria-label="Confirm close tab"
								onKeyDown={(e) => {
									if (e.key === "Escape") settleClose(false);
								}}
								className={cn(tabStyles, "pr-16 bg-destructive/10")}
							>
								<span className="text-sm whitespace-nowrap flex-1 text-left font-medium text-destructive">
									Close?
								</span>
							</div>
							<div className="absolute right-1 top-1/2 -translate-y-1/2 flex items-center gap-0.5">
								<Button
									type="button"
									variant="ghost"
									size="icon"
									autoFocus
									onClick={() => settleClose(true)}
									className="size-6 text-destructive hover:bg-destructive/20"
									aria-label="Confirm close tab"
								>
									<HiMiniCheck className="size-4" />
								</Button>
								<Button
									type="button"
									variant="ghost"
									size="icon"
									onClick={() => settleClose(false)}
									className="size-6 hover:bg-muted"
									aria-label="Cancel close tab"
								>
									<HiMiniXMark className="size-4" />
								</Button>
							</div>
						</>
					) : (
						<>
							<button
								type="button"
								onClick={onSelect}
								onDoubleClick={startEditing}
								onAuxClick={(e) => {
									if (e.button === 1) {
										e.preventDefault();
										onClose();
									}
								}}
								className={tabStyles}
							>
								{tabIcon === "claude" && (
									<img
										src={claudeIcon}
										alt="Claude"
										className="size-3.5 shrink-0"
									/>
								)}
								{tabIcon === "terminal" && (
									<SquareTerminal className="size-3.5 shrink-0 text-current" />
								)}
								{tabIcon === "diff" && (
									<GitCompare className="size-3.5 shrink-0 text-current" />
								)}
								<span className="text-sm truncate flex-1 text-left">
									{displayName}
								</span>
								{status && status !== "idle" && (
									<StatusIndicator status={status} />
								)}
							</button>
							<div className="absolute right-1 top-1/2 -translate-y-1/2 hidden items-center gap-0.5 group-hover:flex">
								<Tooltip delayDuration={500}>
									<TooltipTrigger asChild>
										<Button
											type="button"
											variant="ghost"
											size="icon"
											onClick={(e) => {
												e.stopPropagation();
												onClose();
											}}
											className="cursor-pointer size-6 hover:bg-muted"
											aria-label="Close pane"
										>
											<HiMiniXMark className="size-4" />
										</Button>
									</TooltipTrigger>
									<TooltipContent side="top" showArrow={false}>
										Close pane
									</TooltipContent>
								</Tooltip>
							</div>
						</>
					)}
				</div>
			</ContextMenuTrigger>
			<ContextMenuContent>
				<ContextMenuItem onSelect={startEditing}>
					<LuPencil className="size-4 mr-2" />
					Rename
				</ContextMenuItem>
				<ContextMenuSeparator />
				<ContextMenuItem onSelect={onMarkAsUnread}>
					<LuEyeOff className="size-4 mr-2" />
					Mark as Unread
				</ContextMenuItem>
				<ContextMenuSeparator />
				<ContextMenuItem onSelect={onClose}>
					<HiMiniXMark className="size-4 mr-2" />
					Close
				</ContextMenuItem>
			</ContextMenuContent>
		</ContextMenu>
	);
}
