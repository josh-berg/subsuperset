import { cn } from "@subsuperset/ui/utils";
import { LuFolder, LuFolderGit2, LuLaptop, LuLayers } from "react-icons/lu";
import { AsciiSpinner } from "renderer/screens/main/components/AsciiSpinner";
import { StatusIndicator } from "renderer/screens/main/components/StatusIndicator";
import type { ActivePaneStatus } from "shared/tabs-types";
import { STROKE_WIDTH } from "../constants";

interface WorkspaceIconProps {
	isBranchWorkspace: boolean;
	isGitless?: boolean;
	isFeatureProject?: boolean;
	isActive: boolean;
	isUnread: boolean;
	workspaceStatus: ActivePaneStatus | null;
	variant: "collapsed" | "expanded";
}

const OVERLAY_POSITION = {
	collapsed: "top-1 right-1",
	expanded: "-top-0.5 -right-0.5",
} as const;

export function WorkspaceIcon({
	isBranchWorkspace,
	isGitless = false,
	isFeatureProject = false,
	isActive,
	isUnread,
	workspaceStatus,
	variant,
}: WorkspaceIconProps) {
	const overlayPosition = OVERLAY_POSITION[variant];
	// In the expanded row the agent chip carries the status light.
	const showStatusHere = variant === "collapsed";
	const iconColor = isActive ? "text-foreground" : "text-muted-foreground";
	const iconClass = cn(
		"size-4",
		variant === "expanded" && "transition-colors",
		iconColor,
	);

	return (
		<>
			{showStatusHere && workspaceStatus === "working" ? (
				<AsciiSpinner className="text-base" />
			) : isGitless && isFeatureProject ? (
				<LuLayers className={iconClass} strokeWidth={STROKE_WIDTH} />
			) : isGitless ? (
				<LuFolder className={iconClass} strokeWidth={STROKE_WIDTH} />
			) : isBranchWorkspace ? (
				<LuLaptop className={iconClass} strokeWidth={STROKE_WIDTH} />
			) : (
				<LuFolderGit2 className={iconClass} strokeWidth={STROKE_WIDTH} />
			)}
			{workspaceStatus &&
				(showStatusHere ? workspaceStatus !== "working" : false) && (
					<span className={cn("absolute", overlayPosition)}>
						<StatusIndicator status={workspaceStatus} />
					</span>
				)}
			{isUnread && !workspaceStatus && (
				<span className={cn("absolute flex size-2", overlayPosition)}>
					<span className="relative inline-flex size-2 rounded-full bg-blue-500" />
				</span>
			)}
		</>
	);
}
