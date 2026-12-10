import { useMemo } from "react";
import { electronTrpc } from "renderer/lib/electron-trpc";
import {
	orderTicketMembers,
	parseMemberOrder,
} from "../../utils/orderTicketMembers";
import type { SidebarGroupInput } from "../useAttentionGroups";

export interface TicketMember {
	workspaceId: string;
	name: string;
	branch: string;
	type: "worktree" | "branch";
	projectId: string;
	projectName: string;
}

export interface TicketViewModel {
	id: string;
	name: string;
	jiraKey: string | null;
	color: string;
	members: TicketMember[];
	/** Repos the ticket already has a workspace in. */
	projectIds: string[];
}

interface TicketGroupInput
	extends Omit<SidebarGroupInput, "workspaces" | "sections"> {
	workspaces: Array<{
		id: string;
		name: string;
		branch: string;
		type: "worktree" | "branch";
		ticketId: string | null;
	}>;
	sections?: Array<{
		workspaces: Array<{
			id: string;
			name: string;
			branch: string;
			type: "worktree" | "branch";
			ticketId: string | null;
		}>;
	}>;
}

/**
 * Tickets with their member workspaces. Members are derived from the grouped
 * workspace list (each workspace carries a `ticketId`), so a ticket whose
 * members are all gone simply does not appear.
 */
export function useTickets(
	groups: readonly TicketGroupInput[],
): TicketViewModel[] {
	const { data: tickets = [] } = electronTrpc.workspaces.listTickets.useQuery();

	return useMemo(() => {
		const membersByTicket = new Map<string, TicketMember[]>();
		for (const group of groups) {
			const all = [
				...group.workspaces,
				...(group.sections ?? []).flatMap((s) => s.workspaces),
			];
			for (const workspace of all) {
				if (!workspace.ticketId) continue;
				const list = membersByTicket.get(workspace.ticketId) ?? [];
				list.push({
					workspaceId: workspace.id,
					name: workspace.name,
					branch: workspace.branch,
					type: workspace.type,
					projectId: group.project.id,
					projectName: group.project.name,
				});
				membersByTicket.set(workspace.ticketId, list);
			}
		}
		return tickets.flatMap((ticket) => {
			const members = membersByTicket.get(ticket.id);
			if (!members || members.length === 0) return [];
			return [
				{
					id: ticket.id,
					name: ticket.name,
					jiraKey: ticket.jiraKey,
					color: ticket.color,
					members: orderTicketMembers(
						members,
						parseMemberOrder(ticket.memberOrder),
					),
					projectIds: [...new Set(members.map((m) => m.projectId))],
				},
			];
		});
	}, [tickets, groups]);
}
