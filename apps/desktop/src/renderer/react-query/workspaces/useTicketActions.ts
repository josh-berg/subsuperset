import { toast } from "@subsuperset/ui/sonner";
import { electronTrpc } from "renderer/lib/electron-trpc";
import { useWorkspaceSidebarStore } from "renderer/stores/workspace-sidebar-state";
import { invalidateWorkspaceQueries } from "./invalidateWorkspaceQueries";

export const DEFAULT_TICKET_NAME = "New ticket";

/**
 * Mutations for tickets (labels that group workspaces across repos). Every
 * action refreshes the workspace queries and reports failures as a toast.
 */
export function useTicketActions() {
	const utils = electronTrpc.useUtils();
	const createTicket = electronTrpc.workspaces.createTicket.useMutation();
	const renameTicket = electronTrpc.workspaces.renameTicket.useMutation();
	const setJiraKey = electronTrpc.workspaces.setTicketJiraKey.useMutation();
	const addWorkspaces =
		electronTrpc.workspaces.addWorkspacesToTicket.useMutation();
	const removeWorkspace =
		electronTrpc.workspaces.removeWorkspaceFromTicket.useMutation();
	const deleteTicket = electronTrpc.workspaces.deleteTicket.useMutation();

	async function run(label: string, action: () => Promise<unknown>) {
		try {
			await action();
			await invalidateWorkspaceQueries(utils);
		} catch (error) {
			toast.error(
				`Failed to ${label}: ${error instanceof Error ? error.message : "Unknown error"}`,
			);
		}
	}

	return {
		/** Groups workspaces into a new ticket and starts renaming it inline. */
		group: ({
			workspaceIds,
			name = DEFAULT_TICKET_NAME,
		}: {
			workspaceIds: string[];
			name?: string;
		}) =>
			run("group workspaces", async () => {
				const ticket = await createTicket.mutateAsync({ name, workspaceIds });
				useWorkspaceSidebarStore.getState().setRenamingTicketId(ticket.id);
			}),
		add: ({
			ticketId,
			workspaceIds,
		}: {
			ticketId: string;
			workspaceIds: string[];
		}) =>
			run("add to ticket", () =>
				addWorkspaces.mutateAsync({ ticketId, workspaceIds }),
			),
		remove: (workspaceId: string) =>
			run("remove from ticket", () =>
				removeWorkspace.mutateAsync({ workspaceId }),
			),
		rename: ({ id, name }: { id: string; name: string }) =>
			run("rename ticket", () => renameTicket.mutateAsync({ id, name })),
		setJiraKey: ({ id, jiraKey }: { id: string; jiraKey: string | null }) =>
			run("update Jira key", () => setJiraKey.mutateAsync({ id, jiraKey })),
		delete: (id: string) =>
			run("delete ticket", () => deleteTicket.mutateAsync({ id })),
	};
}
