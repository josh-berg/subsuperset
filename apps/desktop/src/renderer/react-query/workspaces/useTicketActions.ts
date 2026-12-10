import { toast } from "@subsuperset/ui/sonner";
import { electronTrpc } from "renderer/lib/electron-trpc";
import { useCreateTicketModalStore } from "renderer/stores/create-ticket-modal";
import { invalidateWorkspaceQueries } from "./invalidateWorkspaceQueries";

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
	const setMemberOrder =
		electronTrpc.workspaces.setTicketMemberOrder.useMutation();
	const deleteTicket = electronTrpc.workspaces.deleteTicket.useMutation();

	async function run(label: string, action: () => Promise<unknown>) {
		try {
			await action();
			await invalidateWorkspaceQueries(utils);
			return true;
		} catch (error) {
			toast.error(
				`Failed to ${label}: ${error instanceof Error ? error.message : "Unknown error"}`,
			);
			return false;
		}
	}

	return {
		/** Opens the new-ticket modal to name a ticket for these workspaces. */
		group: ({ workspaceIds }: { workspaceIds: string[] }) =>
			useCreateTicketModalStore.getState().open(workspaceIds),
		/** Creates the ticket; resolves to whether it succeeded. */
		create: ({
			workspaceIds,
			name,
			jiraKey,
		}: {
			workspaceIds: string[];
			name: string;
			jiraKey: string | null;
		}) =>
			run("create ticket", () =>
				createTicket.mutateAsync({ name, jiraKey, workspaceIds }),
			),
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
		setMemberOrder: ({
			id,
			workspaceIds,
		}: {
			id: string;
			workspaceIds: string[];
		}) =>
			run("reorder ticket", () =>
				setMemberOrder.mutateAsync({ id, workspaceIds }),
			),
		delete: (id: string) =>
			run("delete ticket", () => deleteTicket.mutateAsync({ id })),
	};
}
