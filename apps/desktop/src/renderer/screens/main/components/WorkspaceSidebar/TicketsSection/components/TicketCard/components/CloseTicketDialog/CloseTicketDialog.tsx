import {
	AlertDialog,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from "@subsuperset/ui/alert-dialog";
import { Button } from "@subsuperset/ui/button";
import { Checkbox } from "@subsuperset/ui/checkbox";
import { Label } from "@subsuperset/ui/label";
import { useState } from "react";
import { electronTrpc } from "renderer/lib/electron-trpc";
import {
	useCloseWorkspace,
	useDeleteWorkspace,
	useTicketActions,
} from "renderer/react-query/workspaces";
import { deleteWithToast } from "renderer/routes/_authenticated/components/TeardownLogsDialog";
import type { TicketViewModel } from "../../../../../hooks/useTickets";

interface CloseTicketDialogProps {
	ticket: TicketViewModel;
	open: boolean;
	onOpenChange: (open: boolean) => void;
}

/**
 * Closing a ticket deletes the ticket itself. Optionally it also removes every
 * member the same way the per-workspace "Close Worktree" dialog does: worktrees
 * are deleted (killing their terminals), branch workspaces are just closed.
 */
export function CloseTicketDialog({
	ticket,
	open,
	onOpenChange,
}: CloseTicketDialogProps) {
	const ticketActions = useTicketActions();
	const deleteWorkspace = useDeleteWorkspace();
	const closeWorkspace = useCloseWorkspace();
	const { data: deleteLocalBranchDefault } =
		electronTrpc.settings.getDeleteLocalBranch.useQuery(undefined, {
			enabled: open,
		});
	const [deleteWorktrees, setDeleteWorktrees] = useState(false);

	const handleClose = async () => {
		onOpenChange(false);
		const members = ticket.members;
		await ticketActions.delete(ticket.id);
		if (!deleteWorktrees) return;

		const deleteLocalBranch = deleteLocalBranchDefault ?? false;
		for (const member of members) {
			if (member.type === "branch") {
				try {
					await closeWorkspace.mutateAsync({ id: member.workspaceId });
				} catch (error) {
					console.error("[tickets] failed to close workspace", error);
				}
				continue;
			}
			await deleteWithToast({
				name: member.name,
				deleteFn: () =>
					deleteWorkspace.mutateAsync({
						id: member.workspaceId,
						deleteLocalBranch,
					}),
				forceDeleteFn: () =>
					deleteWorkspace.mutateAsync({
						id: member.workspaceId,
						deleteLocalBranch,
						force: true,
					}),
			});
		}
	};

	const count = ticket.members.length;

	return (
		<AlertDialog
			open={open}
			onOpenChange={(next) => {
				if (!next) setDeleteWorktrees(false);
				onOpenChange(next);
			}}
		>
			<AlertDialogContent className="max-w-[340px] gap-0 p-0">
				<AlertDialogHeader className="px-4 pt-4 pb-2">
					<AlertDialogTitle className="font-medium">
						Close ticket "{ticket.name}"?
					</AlertDialogTitle>
					<AlertDialogDescription className="text-muted-foreground">
						This removes the ticket. Its{" "}
						{count === 1 ? "worktree stays" : `${count} worktrees stay`} in the
						sidebar unless you also delete them.
					</AlertDialogDescription>
				</AlertDialogHeader>
				<div className="px-4 pb-2">
					<div className="flex items-center gap-2">
						<Checkbox
							id="close-ticket-delete-worktrees"
							checked={deleteWorktrees}
							onCheckedChange={(checked) =>
								setDeleteWorktrees(checked === true)
							}
						/>
						<Label
							htmlFor="close-ticket-delete-worktrees"
							className="cursor-pointer select-none text-xs text-muted-foreground"
						>
							Also delete the worktrees and close their terminals
						</Label>
					</div>
				</div>
				<AlertDialogFooter className="flex-row justify-end gap-2 px-4 pt-2 pb-4">
					<Button
						variant="ghost"
						size="sm"
						className="h-7 px-3 text-xs"
						onClick={() => onOpenChange(false)}
					>
						Cancel
					</Button>
					<Button
						variant={deleteWorktrees ? "destructive" : "secondary"}
						size="sm"
						className="h-7 px-3 text-xs"
						onClick={() => void handleClose()}
					>
						{deleteWorktrees ? "Close and delete" : "Close ticket"}
					</Button>
				</AlertDialogFooter>
			</AlertDialogContent>
		</AlertDialog>
	);
}
