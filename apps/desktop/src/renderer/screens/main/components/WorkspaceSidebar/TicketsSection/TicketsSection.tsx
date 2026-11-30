import { useWorkspaceSidebarStore } from "renderer/stores/workspace-sidebar-state";
import type { AttentionAvatar } from "../hooks/useAttentionGroups";
import type { TicketViewModel } from "../hooks/useTickets";
import { SectionHeader } from "../SectionHeader";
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
	const collapsedTicketIds = useWorkspaceSidebarStore(
		(s) => s.collapsedTicketIds,
	);
	const setTicketsCollapsed = useWorkspaceSidebarStore(
		(s) => s.setTicketsCollapsed,
	);
	if (tickets.length === 0) return null;
	const ticketIds = tickets.map((t) => t.id);
	const allCollapsed = ticketIds.every((id) => collapsedTicketIds.includes(id));
	return (
		<div className="flex flex-col gap-2 pt-2 pb-1">
			<SectionHeader
				label="Tickets"
				count={tickets.length}
				allCollapsed={allCollapsed}
				onToggleAll={() => setTicketsCollapsed(ticketIds, !allCollapsed)}
				className="pb-0"
			/>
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
