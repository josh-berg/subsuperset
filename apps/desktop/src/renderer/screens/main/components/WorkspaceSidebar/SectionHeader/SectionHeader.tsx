import {
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from "@subsuperset/ui/tooltip";
import { cn } from "@subsuperset/ui/utils";
import { LuChevronsDownUp, LuChevronsUpDown } from "react-icons/lu";

interface SectionHeaderProps {
	label: string;
	count: number;
	/** True when every item in the section is collapsed. */
	allCollapsed: boolean;
	onToggleAll: () => void;
	className?: string;
}

/**
 * Static heading for a sidebar section (Tickets, Projects, Repos, Folders)
 * with one button that collapses or expands every item inside it.
 */
export function SectionHeader({
	label,
	count,
	allCollapsed,
	onToggleAll,
	className,
}: SectionHeaderProps) {
	const actionLabel = allCollapsed
		? `Expand all ${label}`
		: `Collapse all ${label}`;
	return (
		<div
			className={cn(
				"flex items-center gap-1 px-3 pb-0.5 text-xs font-medium uppercase tracking-wider text-muted-foreground/70 select-none",
				className,
			)}
		>
			<span className="truncate">{label}</span>
			<span className="text-muted-foreground/50">{count}</span>
			<Tooltip delayDuration={300}>
				<TooltipTrigger asChild>
					<button
						type="button"
						onClick={onToggleAll}
						aria-label={actionLabel}
						className="ml-auto rounded p-0.5 text-muted-foreground/70 transition-colors hover:bg-accent/50 hover:text-foreground"
					>
						{allCollapsed ? (
							<LuChevronsUpDown className="size-3.5" />
						) : (
							<LuChevronsDownUp className="size-3.5" />
						)}
					</button>
				</TooltipTrigger>
				<TooltipContent side="top">{actionLabel}</TooltipContent>
			</Tooltip>
		</div>
	);
}
