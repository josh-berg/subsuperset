import { cn } from "@superset/ui/utils";
import type { TicketPrState } from "../../../../../utils/summarizeTicketProgress";

const SEGMENT_CLASS: Record<TicketPrState, string> = {
	merged: "bg-purple-500",
	open: "bg-green-500",
	draft: "bg-amber-500/50",
	closed: "bg-muted-foreground/20",
	none: "bg-muted-foreground/20",
};

/** One segment per ticket member, colored by its pull request state. */
export function TicketProgressStrip({
	states,
}: {
	states: readonly TicketPrState[];
}) {
	return (
		<div className="flex h-1 gap-0.5" aria-hidden>
			{states.map((state, index) => (
				<span
					// biome-ignore lint/suspicious/noArrayIndexKey: segments are positional
					key={index}
					className={cn("h-full flex-1 rounded-full", SEGMENT_CLASS[state])}
				/>
			))}
		</div>
	);
}
