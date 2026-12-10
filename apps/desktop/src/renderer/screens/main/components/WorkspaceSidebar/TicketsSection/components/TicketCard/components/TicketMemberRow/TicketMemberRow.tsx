import { cn } from "@subsuperset/ui/utils";
import { useMatchRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef } from "react";
import { useDrag, useDrop } from "react-dnd";
import { navigateToWorkspace } from "renderer/routes/_authenticated/_dashboard/utils/workspace-navigation";
import { useTabsStore } from "renderer/stores/tabs/store";
import { PROJECT_COLOR_DEFAULT } from "shared/constants/project-colors";
import type { AttentionAvatar } from "../../../../../hooks/useAttentionGroups";
import { useWorkspaceGitSummary } from "../../../../../hooks/useWorkspaceGitSummary";
import { ProjectThumbnail } from "../../../../../ProjectSection/ProjectThumbnail";
import { RunningTabCounts } from "../../../../../RunningTabCounts";
import type { AttentionStatus } from "../../../../../utils/getAttentionGroups";
import { SyncCapsule } from "../../../../../WorkspaceListItem/components/SyncCapsule";

const DOT_CLASS: Record<AttentionStatus, string> = {
	permission: "bg-bad",
	review: "bg-ok",
	working: "bg-warn",
};

const PR_CHIP_CLASS = {
	merged: "text-merged",
	open: "text-ok",
	draft: "text-muted-foreground",
	closed: "text-bad",
} as const;

interface TicketMemberRowProps {
	workspaceId: string;
	projectId: string;
	name: string;
	avatar: AttentionAvatar | undefined;
	projectName: string;
	status: AttentionStatus | undefined;
	ticketId: string;
	/** Position within the ticket, to tell where a dropped row will land. */
	index: number;
	/** Called when another member of the same ticket is dropped on this row. */
	onMove: (draggedId: string, targetId: string) => void;
}

const TICKET_MEMBER_DND_TYPE = "TICKET_MEMBER";

interface TicketMemberDragItem {
	workspaceId: string;
	ticketId: string;
	index: number;
	/** Row last hovered; the reorder is committed from it when the drag ends. */
	targetId?: string;
}

/**
 * A ticket member: state dot, repo avatar, name, and a right column with the
 * running Claude/terminal chips above the sync capsule and PR chip.
 */
export function TicketMemberRow({
	workspaceId,
	projectId,
	name,
	avatar,
	projectName,
	status,
	ticketId,
	index,
	onMove,
}: TicketMemberRowProps) {
	const navigate = useNavigate();
	const matchRoute = useMatchRoute();
	const isActive = !!matchRoute({
		to: "/workspace/$workspaceId",
		params: { workspaceId },
		fuzzy: true,
	});
	const clearWorkspaceAttentionStatus = useTabsStore(
		(s) => s.clearWorkspaceAttentionStatus,
	);
	const summary = useWorkspaceGitSummary(workspaceId);
	const pr = summary?.pr ?? null;

	const rowRef = useRef<HTMLDivElement>(null);
	const onMoveRef = useRef(onMove);
	onMoveRef.current = onMove;
	const [{ isDragging }, drag] = useDrag(
		() => ({
			type: TICKET_MEMBER_DND_TYPE,
			item: (): TicketMemberDragItem => ({ workspaceId, ticketId, index }),
			// Like workspace rows, commit the move when the drag ends.
			end: (item) => {
				if (item?.targetId && item.targetId !== item.workspaceId) {
					onMoveRef.current(item.workspaceId, item.targetId);
				}
			},
			collect: (monitor) => ({ isDragging: monitor.isDragging() }),
		}),
		[workspaceId, ticketId, index],
	);
	const [{ dropEdge }, drop] = useDrop(
		() => ({
			accept: TICKET_MEMBER_DND_TYPE,
			canDrop: (item: TicketMemberDragItem) =>
				item.ticketId === ticketId && item.workspaceId !== workspaceId,
			hover: (item: TicketMemberDragItem) => {
				if (item.ticketId === ticketId && item.workspaceId !== workspaceId) {
					item.targetId = workspaceId;
				}
			},
			collect: (monitor) => {
				const item = monitor.getItem<TicketMemberDragItem | null>();
				if (!item || !monitor.isOver() || !monitor.canDrop()) {
					return { dropEdge: null as "top" | "bottom" | null };
				}
				// Dragging up lands before this row, dragging down lands after it.
				return {
					dropEdge: (item.index > index ? "top" : "bottom") as "top" | "bottom",
				};
			},
		}),
		[workspaceId, ticketId, index],
	);

	useEffect(() => {
		drag(drop(rowRef));
	}, [drag, drop]);

	const open = () => {
		clearWorkspaceAttentionStatus(workspaceId);
		navigateToWorkspace(workspaceId, navigate);
	};

	return (
		// biome-ignore lint/a11y/useSemanticElements: a <button> is not a reliable HTML5 drag source
		<div
			ref={rowRef}
			role="button"
			tabIndex={0}
			onClick={open}
			onKeyDown={(e) => {
				if (e.key === "Enter" || e.key === " ") {
					e.preventDefault();
					open();
				}
			}}
			aria-current={isActive ? "page" : undefined}
			className={cn(
				"flex w-full cursor-pointer select-none items-center gap-1.5 rounded-lg px-1.5 py-1.5 text-left transition-colors hover:bg-accent/50",
				isActive && "bg-accent/60",
				isDragging && "opacity-40",
				dropEdge && "relative",
				dropEdge === "top" &&
					"before:absolute before:inset-x-1 before:-top-0.5 before:h-0.5 before:rounded-full before:bg-primary",
				dropEdge === "bottom" &&
					"after:absolute after:inset-x-1 after:-bottom-0.5 after:h-0.5 after:rounded-full after:bg-primary",
			)}
		>
			<span
				className={cn(
					"size-1.5 shrink-0 rounded-full",
					status ? DOT_CLASS[status] : "bg-muted-foreground/30",
				)}
			/>
			<ProjectThumbnail
				projectId={projectId}
				projectName={avatar?.projectName ?? projectName}
				projectColor={avatar?.projectColor ?? PROJECT_COLOR_DEFAULT}
				iconUrl={avatar?.iconUrl}
				iconLetter={avatar?.iconLetter}
				hideImage={avatar?.hideImage}
				className="shrink-0"
			/>
			<span className="flex min-w-0 flex-1 flex-col gap-px" title={name}>
				<span className="truncate text-[9px] font-medium uppercase leading-3 tracking-wider text-muted-foreground">
					{avatar?.projectName ?? projectName}
				</span>
				<span className="truncate text-xs">{name}</span>
			</span>
			<span className="flex shrink-0 flex-col items-end gap-1">
				<RunningTabCounts workspaceIds={[workspaceId]} />
				{(summary || pr) && (
					<span className="flex items-center gap-1.5">
						{summary && pr?.state !== "merged" && (
							<SyncCapsule
								behind={summary.behindBase}
								ahead={summary.aheadUnpushed}
							/>
						)}
						{pr && (
							<span className={cn("text-[10px]", PR_CHIP_CLASS[pr.state])}>
								#{pr.number}
							</span>
						)}
					</span>
				)}
			</span>
		</div>
	);
}
