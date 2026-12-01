import {
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from "@subsuperset/ui/tooltip";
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

	if (isCollapsed) {
		return (
			<div className="mx-1.5 flex flex-col items-center gap-1 border-t border-border p-2">
				<Tooltip delayDuration={300}>
					<TooltipTrigger asChild>
						<button
							type="button"
							onClick={handleClick}
							className="group flex items-center justify-center size-9 rounded-xl border border-border bg-card/60 hover:bg-accent/50 transition-colors"
						>
							<div className="flex items-center justify-center size-5 rounded bg-accent">
								<LuPlus className="size-3" strokeWidth={STROKE_WIDTH_THICK} />
							</div>
						</button>
					</TooltipTrigger>
					<TooltipContent side="right">New Project</TooltipContent>
				</Tooltip>
				<PullAllButton isCollapsed gitWorkspaces={gitWorkspaces} />
			</div>
		);
	}

	return (
		<div className="@container mx-2 border-t border-border p-2">
			<div className="flex items-center gap-2">
				<Tooltip delayDuration={300}>
					<TooltipTrigger asChild>
						<button
							type="button"
							onClick={handleClick}
							className="group flex h-9 min-w-0 flex-1 items-center justify-center gap-2 rounded-xl border border-border bg-card/60 px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent/50 hover:text-foreground @max-[260px]:flex-none @max-[260px]:size-9 @max-[260px]:px-0"
						>
							<LuPlus
								className="size-4 shrink-0"
								strokeWidth={STROKE_WIDTH_THICK}
							/>
							<span className="truncate @max-[260px]:hidden">New Project</span>
						</button>
					</TooltipTrigger>
					<TooltipContent side="top">New Project</TooltipContent>
				</Tooltip>
				<PullAllButton gitWorkspaces={gitWorkspaces} />
			</div>
		</div>
	);
}
