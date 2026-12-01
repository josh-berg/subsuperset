import {
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from "@subsuperset/ui/tooltip";
import { cn } from "@subsuperset/ui/utils";
import { Layers, SquareTerminal } from "lucide-react";
import claudeIcon from "renderer/assets/app-icons/preset-icons/claude.svg";
import { getStatusTooltip } from "renderer/screens/main/components/StatusIndicator";
import { useRunningTabCounts } from "./useRunningTabCounts";
import { useWorkspaceAgentStatus } from "./useWorkspaceAgentStatus";

interface RunningTabCountsProps {
	/** Workspace ids to aggregate over (one id for a workspace row). */
	workspaceIds: string[];
	/** When set (repo headers), shows a workspace count and always renders. */
	workspaceCount?: number;
	className?: string;
}

const STATUS_DOT = {
	permission: "bg-bad",
	working: "bg-warn",
	review: "bg-ok",
} as const;

/**
 * One uniform chip for agent activity: the Claude icon carries the status
 * light (red needs input, amber working, green ready) with the number of
 * running Claude sessions beside it, then terminal tabs. Used on workspace
 * rows and, aggregated, on repo headers. Renders nothing when idle.
 */
export function RunningTabCounts({
	workspaceIds,
	workspaceCount,
	className,
}: RunningTabCountsProps) {
	const { claude, terminal } = useRunningTabCounts(workspaceIds);
	const status = useWorkspaceAgentStatus(workspaceIds);

	if (workspaceCount === undefined && claude === 0 && terminal === 0 && !status)
		return null;

	return (
		<div
			className={cn(
				"flex h-5 shrink-0 items-center gap-1.5 rounded-md border border-border px-1.5 text-[11px] text-muted-foreground tabular-nums",
				className,
			)}
		>
			{workspaceCount !== undefined && (
				<Tooltip delayDuration={300}>
					<TooltipTrigger asChild>
						<span className="flex items-center gap-1">
							<Layers className="size-3 shrink-0" />
							{workspaceCount}
						</span>
					</TooltipTrigger>
					<TooltipContent side="top" sideOffset={4}>
						{workspaceCount} {workspaceCount === 1 ? "workspace" : "workspaces"}
					</TooltipContent>
				</Tooltip>
			)}
			{workspaceCount !== undefined &&
				(claude > 0 || terminal > 0 || status) && (
					<span aria-hidden className="h-3 w-px shrink-0 bg-border" />
				)}
			{(claude > 0 || status) && (
				<Tooltip delayDuration={300}>
					<TooltipTrigger asChild>
						<span className="flex items-center gap-1">
							<span className="relative flex">
								<img src={claudeIcon} alt="" className="size-3 shrink-0" />
								{status && (
									<span className="absolute -top-0.5 -right-0.5 flex size-1.5">
										{status !== "review" && (
											<span
												className={cn(
													"absolute inline-flex h-full w-full animate-ping rounded-full opacity-75",
													STATUS_DOT[status],
												)}
											/>
										)}
										<span
											className={cn(
												"relative inline-flex size-1.5 rounded-full",
												STATUS_DOT[status],
											)}
										/>
									</span>
								)}
							</span>
							{claude > 0 && claude}
						</span>
					</TooltipTrigger>
					<TooltipContent side="top" sideOffset={4}>
						{status ? `${getStatusTooltip(status)} · ` : ""}
						{claude} Claude {claude === 1 ? "session" : "sessions"} running
					</TooltipContent>
				</Tooltip>
			)}
			{terminal > 0 && (
				<Tooltip delayDuration={300}>
					<TooltipTrigger asChild>
						<span className="flex items-center gap-1">
							<SquareTerminal className="size-3 shrink-0" />
							{terminal}
						</span>
					</TooltipTrigger>
					<TooltipContent side="top" sideOffset={4}>
						{terminal} {terminal === 1 ? "terminal" : "terminals"} running
					</TooltipContent>
				</Tooltip>
			)}
		</div>
	);
}
