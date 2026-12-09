import { cn } from "@subsuperset/ui/utils";
import { useMatchRoute, useNavigate } from "@tanstack/react-router";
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

	return (
		<button
			type="button"
			onClick={() => {
				clearWorkspaceAttentionStatus(workspaceId);
				navigateToWorkspace(workspaceId, navigate);
			}}
			aria-current={isActive ? "page" : undefined}
			className={cn(
				"flex w-full items-center gap-1.5 rounded-lg px-1.5 py-1.5 text-left transition-colors hover:bg-accent/50",
				isActive && "bg-accent/60",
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
						{summary && (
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
		</button>
	);
}
