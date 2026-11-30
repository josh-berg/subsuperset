import type { AttentionAvatar } from "../hooks/useAttentionGroups";
import type { TicketViewModel } from "../hooks/useTickets";
import type { AttentionStatus } from "../utils/getAttentionGroups";
import { TicketCard } from "./components/TicketCard";

interface TicketsSectionProps {
	tickets: TicketViewModel[];
	repos: Array<{ id: string; name: string }>;
	statusByWorkspace: Map<string, AttentionStatus>;
	avatars: Map<string, AttentionAvatar>;
}

/** Ticket cards pinned above the repo list on the Projects tab. */
export function TicketsSection({
	tickets,
	repos,
	statusByWorkspace,
	avatars,
}: TicketsSectionProps) {
	if (tickets.length === 0) return null;
	return (
		<div className="flex flex-col gap-2 pt-2 pb-1">
			{tickets.map((ticket) => (
				<TicketCard
					key={ticket.id}
					ticket={ticket}
					repos={repos}
					statusByWorkspace={statusByWorkspace}
					avatars={avatars}
				/>
			))}
		</div>
	);
}
