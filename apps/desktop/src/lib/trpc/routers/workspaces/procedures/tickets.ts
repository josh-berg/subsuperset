import { tickets, workspaces } from "@subsuperset/local-db";
import { asc, eq, inArray } from "drizzle-orm";
import { localDb } from "main/lib/local-db";
import { z } from "zod";
import { publicProcedure, router } from "../../..";
import { pruneEmptyTickets } from "../utils/db-helpers";
import { pickTicketColor, TICKET_COLORS } from "../utils/ticket-colors";

function normalizeJiraKey(value: string | null | undefined): string | null {
	const trimmed = value?.trim();
	return trimmed ? trimmed : null;
}

function assignWorkspaces(ticketId: string, workspaceIds: string[]) {
	if (workspaceIds.length === 0) return;
	localDb
		.update(workspaces)
		.set({ ticketId })
		.where(inArray(workspaces.id, workspaceIds))
		.run();
}

/**
 * Tickets are labels over existing workspaces. A workspace belongs to at most
 * one ticket; a ticket with no members is deleted automatically.
 */
export const createTicketsProcedures = () => {
	return router({
		listTickets: publicProcedure.query(() => {
			return localDb
				.select()
				.from(tickets)
				.orderBy(asc(tickets.tabOrder))
				.all();
		}),

		createTicket: publicProcedure
			.input(
				z.object({
					name: z.string().trim().min(1),
					jiraKey: z.string().nullish(),
					workspaceIds: z.array(z.string()).min(1),
				}),
			)
			.mutation(({ input }) => {
				const existing = localDb.select().from(tickets).all();
				const nextTabOrder =
					existing.reduce((max, t) => Math.max(max, t.tabOrder), -1) + 1;

				const ticket = localDb
					.insert(tickets)
					.values({
						name: input.name,
						jiraKey: normalizeJiraKey(input.jiraKey),
						color: pickTicketColor(existing.map((t) => t.color)),
						tabOrder: nextTabOrder,
					})
					.returning()
					.get();

				assignWorkspaces(ticket.id, input.workspaceIds);
				// Members may have left older tickets empty.
				pruneEmptyTickets();
				return ticket;
			}),

		renameTicket: publicProcedure
			.input(z.object({ id: z.string(), name: z.string().trim().min(1) }))
			.mutation(({ input }) => {
				localDb
					.update(tickets)
					.set({ name: input.name })
					.where(eq(tickets.id, input.id))
					.run();
				return { success: true };
			}),

		setTicketJiraKey: publicProcedure
			.input(z.object({ id: z.string(), jiraKey: z.string().nullable() }))
			.mutation(({ input }) => {
				localDb
					.update(tickets)
					.set({ jiraKey: normalizeJiraKey(input.jiraKey) })
					.where(eq(tickets.id, input.id))
					.run();
				return { success: true };
			}),

		setTicketColor: publicProcedure
			.input(z.object({ id: z.string(), color: z.enum(TICKET_COLORS) }))
			.mutation(({ input }) => {
				localDb
					.update(tickets)
					.set({ color: input.color })
					.where(eq(tickets.id, input.id))
					.run();
				return { success: true };
			}),

		addWorkspacesToTicket: publicProcedure
			.input(
				z.object({
					ticketId: z.string(),
					workspaceIds: z.array(z.string()).min(1),
				}),
			)
			.mutation(({ input }) => {
				assignWorkspaces(input.ticketId, input.workspaceIds);
				pruneEmptyTickets();
				return { success: true };
			}),

		removeWorkspaceFromTicket: publicProcedure
			.input(z.object({ workspaceId: z.string() }))
			.mutation(({ input }) => {
				localDb
					.update(workspaces)
					.set({ ticketId: null })
					.where(eq(workspaces.id, input.workspaceId))
					.run();
				pruneEmptyTickets();
				return { success: true };
			}),

		setTicketMemberOrder: publicProcedure
			.input(
				z.object({
					id: z.string(),
					workspaceIds: z.array(z.string()).max(500),
				}),
			)
			.mutation(({ input }) => {
				localDb
					.update(tickets)
					.set({ memberOrder: JSON.stringify(input.workspaceIds) })
					.where(eq(tickets.id, input.id))
					.run();
				return { success: true };
			}),

		deleteTicket: publicProcedure
			.input(z.object({ id: z.string() }))
			.mutation(({ input }) => {
				// The foreign key is ON DELETE SET NULL, so members are released.
				localDb.delete(tickets).where(eq(tickets.id, input.id)).run();
				return { success: true };
			}),
	});
};
