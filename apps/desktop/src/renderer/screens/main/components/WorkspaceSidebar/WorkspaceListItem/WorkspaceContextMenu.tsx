import {
	ContextMenu,
	ContextMenuContent,
	ContextMenuItem,
	ContextMenuSeparator,
	ContextMenuSub,
	ContextMenuSubContent,
	ContextMenuSubTrigger,
	ContextMenuTrigger,
} from "@subsuperset/ui/context-menu";
import {
	HoverCard,
	HoverCardContent,
	HoverCardTrigger,
} from "@subsuperset/ui/hover-card";
import { useMemo, useRef, useState } from "react";
import {
	LuArrowRightLeft,
	LuBellOff,
	LuCopy,
	LuExternalLink,
	LuEye,
	LuEyeOff,
	LuFolderOpen,
	LuFolderPlus,
	LuMinus,
	LuPencil,
	LuTicket,
	LuX,
} from "react-icons/lu";
import { electronTrpc } from "renderer/lib/electron-trpc";
import {
	useCreateSectionFromWorkspaces,
	useMoveWorkspacesToSection,
	useMoveWorkspaceToSection,
	useTicketActions,
} from "renderer/react-query/workspaces";
import { createContextMenuDeleteDialogCoordinator } from "renderer/react-query/workspaces/useWorkspaceDeleteHandler";
import { useWorkspaceSelectionStore } from "renderer/stores/workspace-selection";
import { STROKE_WIDTH } from "../constants";
import { WorkspaceHoverCardContent } from "./components";
import { HOVER_CARD_CLOSE_DELAY, HOVER_CARD_OPEN_DELAY } from "./constants";

interface WorkspaceContextMenuProps {
	id: string;
	projectId: string;
	name: string;
	worktreePath: string;
	isBranchWorkspace: boolean;
	isGitless: boolean;
	isUnread: boolean;
	workspaceStatus: string | null | undefined;
	sections: { id: string; name: string }[];
	ticketId?: string | null;
	onRename: () => void;
	onOpenInFinder: () => void;
	onOpenInEditor: () => void;
	onCopyPath: () => void;
	onCopyBranch?: () => void;
	onSetUnread: (isUnread: boolean) => void;
	onResetStatus: () => void;
	onDelete: () => void;
	children: React.ReactNode;
}

export function WorkspaceContextMenu({
	id,
	projectId,
	name,
	worktreePath,
	isBranchWorkspace,
	isGitless,
	isUnread,
	workspaceStatus,
	sections,
	ticketId = null,
	onRename,
	onOpenInFinder,
	onOpenInEditor,
	onCopyPath,
	onCopyBranch,
	onSetUnread,
	onResetStatus,
	onDelete,
	children,
}: WorkspaceContextMenuProps) {
	const [isContextMenuOpen, setIsContextMenuOpen] = useState(false);
	const contextMenuSelectionRef = useRef<string[]>([]);
	const contextMenuSelectionProjectRef = useRef<string | null>(null);
	const selectionStore = useWorkspaceSelectionStore;
	const moveToSection = useMoveWorkspaceToSection();
	const bulkMoveToSection = useMoveWorkspacesToSection();
	const ticketActions = useTicketActions();
	const { data: tickets = [] } = electronTrpc.workspaces.listTickets.useQuery();
	const createSectionFromWorkspaces = useCreateSectionFromWorkspaces();
	const deleteDialogCoordinator = useMemo(
		() => createContextMenuDeleteDialogCoordinator(onDelete),
		[onDelete],
	);

	const handleContextMenuOpenChange = (open: boolean) => {
		setIsContextMenuOpen(open);
		if (open) {
			const { selectedIds } = selectionStore.getState();
			contextMenuSelectionRef.current =
				selectedIds.has(id) && selectedIds.size > 1 ? [...selectedIds] : [];
			contextMenuSelectionProjectRef.current =
				selectionStore.getState().selectedProjectId;
		}
	};

	// Tickets accept a selection from any repos; sections only within one repo.
	const ticketTargets = () => {
		const captured = contextMenuSelectionRef.current;
		return captured.length > 1 ? captured : [id];
	};

	const handleGroupAsTicket = () => {
		void ticketActions.group({ workspaceIds: ticketTargets() });
		selectionStore.getState().clearSelection();
	};

	const handleAddToTicket = (targetTicketId: string) => {
		void ticketActions.add({
			ticketId: targetTicketId,
			workspaceIds: ticketTargets(),
		});
		selectionStore.getState().clearSelection();
	};

	const sectionSelection = () =>
		contextMenuSelectionProjectRef.current === projectId
			? contextMenuSelectionRef.current
			: [];

	const handleMoveToSection = (targetSectionId: string | null) => {
		const captured = sectionSelection();
		if (captured.length > 1) {
			bulkMoveToSection.mutate({
				workspaceIds: captured,
				sectionId: targetSectionId,
			});
			selectionStore.getState().clearSelection();
		} else {
			moveToSection.mutate({ workspaceId: id, sectionId: targetSectionId });
		}
	};

	const handleCreateSectionFromSelection = () => {
		const captured = sectionSelection();
		const workspaceIds = captured.length > 1 ? captured : [id];

		createSectionFromWorkspaces.mutate({
			projectId,
			workspaceIds,
		});

		if (captured.length > 1) {
			selectionStore.getState().clearSelection();
		}
	};

	const unreadMenuItem = (
		<ContextMenuItem onSelect={() => onSetUnread(!isUnread)}>
			{isUnread ? (
				<>
					<LuEye className="size-4 mr-2" strokeWidth={STROKE_WIDTH} />
					Mark as Read
				</>
			) : (
				<>
					<LuEyeOff className="size-4 mr-2" strokeWidth={STROKE_WIDTH} />
					Mark as Unread
				</>
			)}
		</ContextMenuItem>
	);

	const commonContextMenuItems = (
		<>
			<ContextMenuItem onSelect={onOpenInFinder}>
				<LuFolderOpen className="size-4 mr-2" strokeWidth={STROKE_WIDTH} />
				Open in Finder
			</ContextMenuItem>
			<ContextMenuItem onSelect={onOpenInEditor}>
				<LuExternalLink className="size-4 mr-2" strokeWidth={STROKE_WIDTH} />
				Open in Editor
			</ContextMenuItem>
			<ContextMenuItem onSelect={onCopyPath}>
				<LuCopy className="size-4 mr-2" strokeWidth={STROKE_WIDTH} />
				Copy Path
			</ContextMenuItem>
			{onCopyBranch && (
				<ContextMenuItem onSelect={onCopyBranch}>
					<LuCopy className="size-4 mr-2" strokeWidth={STROKE_WIDTH} />
					Copy Branch Name
				</ContextMenuItem>
			)}
			<ContextMenuSeparator />
			<ContextMenuSub>
				<ContextMenuSubTrigger>
					<LuArrowRightLeft
						className="size-4 mr-2"
						strokeWidth={STROKE_WIDTH}
					/>
					Move to Section
				</ContextMenuSubTrigger>
				<ContextMenuSubContent>
					<ContextMenuItem onSelect={handleCreateSectionFromSelection}>
						<LuFolderPlus className="size-4 mr-2" strokeWidth={STROKE_WIDTH} />
						New Section
					</ContextMenuItem>
					<ContextMenuSeparator />
					<ContextMenuItem onSelect={() => handleMoveToSection(null)}>
						<LuMinus className="size-4 mr-2" strokeWidth={STROKE_WIDTH} />
						Ungrouped
					</ContextMenuItem>
					{sections.length > 0 && <ContextMenuSeparator />}
					{sections.map((section) => (
						<ContextMenuItem
							key={section.id}
							onSelect={() => handleMoveToSection(section.id)}
						>
							{section.name}
						</ContextMenuItem>
					))}
				</ContextMenuSubContent>
			</ContextMenuSub>
			<ContextMenuSub>
				<ContextMenuSubTrigger>
					<LuTicket className="size-4 mr-2" strokeWidth={STROKE_WIDTH} />
					Add to Ticket
				</ContextMenuSubTrigger>
				<ContextMenuSubContent>
					<ContextMenuItem onSelect={handleGroupAsTicket}>
						<LuTicket className="size-4 mr-2" strokeWidth={STROKE_WIDTH} />
						New Ticket from Selection
					</ContextMenuItem>
					{tickets.length > 0 && <ContextMenuSeparator />}
					{tickets.map((ticket) => (
						<ContextMenuItem
							key={ticket.id}
							disabled={ticket.id === ticketId}
							onSelect={() => handleAddToTicket(ticket.id)}
						>
							{ticket.name}
						</ContextMenuItem>
					))}
					{ticketId && (
						<>
							<ContextMenuSeparator />
							<ContextMenuItem onSelect={() => void ticketActions.remove(id)}>
								<LuMinus className="size-4 mr-2" strokeWidth={STROKE_WIDTH} />
								Remove from Ticket
							</ContextMenuItem>
						</>
					)}
				</ContextMenuSubContent>
			</ContextMenuSub>
			<ContextMenuSeparator />
			{unreadMenuItem}
			{workspaceStatus && (
				<ContextMenuItem onSelect={onResetStatus}>
					<LuBellOff className="size-4 mr-2" strokeWidth={STROKE_WIDTH} />
					Clear Status
				</ContextMenuItem>
			)}
			{(!isBranchWorkspace || isGitless) && (
				<>
					<ContextMenuSeparator />
					<ContextMenuItem
						onSelect={() => {
							deleteDialogCoordinator.requestOpenDeleteDialog();
						}}
					>
						<LuX className="size-4 mr-2" strokeWidth={STROKE_WIDTH} />
						{isGitless ? "Close Workspace" : "Close Worktree"}
					</ContextMenuItem>
				</>
			)}
		</>
	);

	if (isBranchWorkspace) {
		return (
			<ContextMenu onOpenChange={handleContextMenuOpenChange}>
				<ContextMenuTrigger asChild>{children}</ContextMenuTrigger>
				<ContextMenuContent
					onCloseAutoFocus={(event) => {
						deleteDialogCoordinator.handleCloseAutoFocus(event);
					}}
				>
					{commonContextMenuItems}
				</ContextMenuContent>
			</ContextMenu>
		);
	}

	return (
		<HoverCard
			open={isContextMenuOpen ? false : undefined}
			openDelay={HOVER_CARD_OPEN_DELAY}
			closeDelay={HOVER_CARD_CLOSE_DELAY}
		>
			<ContextMenu onOpenChange={handleContextMenuOpenChange}>
				<HoverCardTrigger asChild>
					<ContextMenuTrigger asChild>{children}</ContextMenuTrigger>
				</HoverCardTrigger>
				<ContextMenuContent
					onCloseAutoFocus={(event) => {
						deleteDialogCoordinator.handleCloseAutoFocus(event);
					}}
				>
					<ContextMenuItem onSelect={onRename}>
						<LuPencil className="size-4 mr-2" strokeWidth={STROKE_WIDTH} />
						Rename
					</ContextMenuItem>
					<ContextMenuSeparator />
					{commonContextMenuItems}
				</ContextMenuContent>
			</ContextMenu>
			<HoverCardContent side="right" align="start" className="w-72">
				<WorkspaceHoverCardContent
					workspaceId={id}
					workspaceAlias={name}
					worktreePath={worktreePath}
				/>
			</HoverCardContent>
		</HoverCard>
	);
}
