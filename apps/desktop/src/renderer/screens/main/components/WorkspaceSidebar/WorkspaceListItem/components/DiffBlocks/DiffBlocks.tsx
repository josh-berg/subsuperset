import {
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from "@subsuperset/ui/tooltip";
import { cn } from "@subsuperset/ui/utils";
import {
	computeDiffBlocks,
	DIFF_BLOCK_COUNT,
} from "../../../utils/computeDiffBlocks";
import { formatCompactCount } from "../../../utils/formatCompactCount";

interface DiffBlocksProps {
	additions: number;
	deletions: number;
	className?: string;
}

const BLOCK_INDICES = Array.from({ length: DIFF_BLOCK_COUNT }, (_, i) => i);

/**
 * Five small blocks showing the proportion of added (green) to removed (red)
 * lines, followed by compact counts. Renders nothing when nothing changed.
 */
export function DiffBlocks({
	additions,
	deletions,
	className,
}: DiffBlocksProps) {
	if (additions === 0 && deletions === 0) {
		return null;
	}

	const { green } = computeDiffBlocks({ additions, deletions });

	return (
		<Tooltip delayDuration={300}>
			<TooltipTrigger asChild>
				<span
					className={cn(
						"inline-flex shrink-0 items-center gap-1.5 font-mono text-[11px] tabular-nums",
						className,
					)}
				>
					<span className="inline-flex gap-[1.5px]" aria-hidden>
						{BLOCK_INDICES.map((index) => (
							<span
								key={index}
								className={cn(
									"h-[9px] w-[5px] rounded-[1.5px]",
									index < green ? "bg-diff-added" : "bg-diff-deleted",
								)}
							/>
						))}
					</span>
					<span>
						<span className="text-diff-added">
							+{formatCompactCount(additions)}
						</span>{" "}
						<span className="text-diff-deleted">
							−{formatCompactCount(deletions)}
						</span>
					</span>
				</span>
			</TooltipTrigger>
			<TooltipContent side="bottom" sideOffset={4}>
				{additions} added · {deletions} removed
			</TooltipContent>
		</Tooltip>
	);
}
