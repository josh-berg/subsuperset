import {
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from "@subsuperset/ui/tooltip";
import { cn } from "@subsuperset/ui/utils";
import { useNavigate } from "@tanstack/react-router";
import { LuPlus } from "react-icons/lu";
import { STROKE_WIDTH_THICK } from "./constants";
import { type GitWorkspaceRef, PullAllButton } from "./PullAllButton";

interface WorkspaceSidebarFooterProps {
	isCollapsed?: boolean;
	gitWorkspaces: GitWorkspaceRef[];
}

export function WorkspaceSidebarFooter({
	isCollapsed = false,
	gitWorkspaces,
}: WorkspaceSidebarFooterProps) {
	const navigate = useNavigate();

	const handleClick = () => {
		navigate({ to: "/new-project" });
	};

	return (
		<div
			className={cn(
				"border-t border-border p-2",
				isCollapsed
					? "mx-1.5 flex flex-col items-center gap-1"
					: "mx-2 flex items-center gap-2",
			)}
		>
			<Tooltip delayDuration={300}>
				<TooltipTrigger asChild>
					<button
						type="button"
						onClick={handleClick}
						aria-label="New Project"
						className="group flex items-center justify-center size-9 rounded-xl border border-border bg-card/60 text-muted-foreground transition-colors hover:bg-accent/50 hover:text-foreground"
					>
						<LuPlus
							className="size-4 shrink-0"
							strokeWidth={STROKE_WIDTH_THICK}
						/>
					</button>
				</TooltipTrigger>
				<TooltipContent side={isCollapsed ? "right" : "top"}>
					New Project
				</TooltipContent>
			</Tooltip>
			<PullAllButton isCollapsed={isCollapsed} gitWorkspaces={gitWorkspaces} />
		</div>
	);
}
