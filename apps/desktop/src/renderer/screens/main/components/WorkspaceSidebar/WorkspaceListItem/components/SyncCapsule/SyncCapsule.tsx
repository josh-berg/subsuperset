import {
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from "@subsuperset/ui/tooltip";
import { cn } from "@subsuperset/ui/utils";
import { LuArrowUp, LuFastForward } from "react-icons/lu";
import { classifySync } from "../../../utils/classifySync";

interface SyncCapsuleProps {
	/** Commits the base branch has that this branch lacks (out of date). */
	behind: number;
	/** Commits not yet pushed. */
	ahead: number;
	/** Local (branch-type) workspaces compare against their own remote branch. */
	isBranchWorkspace?: boolean;
	className?: string;
}

const BEHIND_TEXT_CLASS = {
	ok: "text-muted-foreground",
	stale: "text-muted-foreground",
	veryStale: "text-bad",
} as const;

function plural(count: number, noun: string): string {
	return `${count} ${noun}${count === 1 ? "" : "s"}`;
}

/**
 * One bordered capsule holding the sync state of a workspace: commits behind
 * the base branch (amber from 5, red from 15) and unpushed commits (green).
 * Renders nothing when the workspace is fully in sync.
 */
export function SyncCapsule({
	behind,
	ahead,
	isBranchWorkspace = false,
	className,
}: SyncCapsuleProps) {
	if (behind === 0 && ahead === 0) {
		return null;
	}

	const severity = classifySync({ behind });
	const behindTarget = isBranchWorkspace
		? "its remote branch"
		: "the base branch";
	const description = [
		behind > 0 ? `${plural(behind, "commit")} behind ${behindTarget}` : null,
		ahead > 0 ? `${plural(ahead, "unpushed commit")}` : null,
	]
		.filter(Boolean)
		.join(" · ");

	return (
		<Tooltip delayDuration={300}>
			<TooltipTrigger asChild>
				<span
					className={cn(
						"inline-flex shrink-0 items-center gap-1.5 rounded-md border border-border px-1.5",
						"font-mono text-[11px] leading-[17px] tabular-nums",
						className,
					)}
				>
					{behind > 0 && (
						<span
							className={cn(
								"inline-flex items-center gap-0.5",
								BEHIND_TEXT_CLASS[severity],
							)}
						>
							<LuFastForward className="size-2.5" strokeWidth={2} />
							{behind}
						</span>
					)}
					{behind > 0 && ahead > 0 && (
						<span className="h-2.5 w-px bg-border" aria-hidden />
					)}
					{ahead > 0 && (
						<span className="inline-flex items-center gap-0.5 text-ok">
							<LuArrowUp className="size-2.5" strokeWidth={2} />
							{ahead}
						</span>
					)}
				</span>
			</TooltipTrigger>
			<TooltipContent side="bottom" sideOffset={4}>
				{description}
			</TooltipContent>
		</Tooltip>
	);
}
