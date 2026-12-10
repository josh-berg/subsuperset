import { Button } from "@subsuperset/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@subsuperset/ui/dialog";
import { Input } from "@subsuperset/ui/input";
import { Label } from "@subsuperset/ui/label";
import { useState } from "react";
import { useTicketActions } from "renderer/react-query/workspaces";
import { useCreateTicketModalStore } from "renderer/stores/create-ticket-modal";

/**
 * Asks for the ticket name (and an optional Jira number) before grouping the
 * chosen workspaces into a new ticket.
 */
export function CreateTicketDialog() {
	const workspaceIds = useCreateTicketModalStore((s) => s.workspaceIds);
	const close = useCreateTicketModalStore((s) => s.close);
	const open = workspaceIds !== null;

	return (
		<Dialog open={open} onOpenChange={(next) => !next && close()}>
			<DialogContent
				className="max-w-[380px]"
				// Opened from a context menu: its focus restore must not dismiss us.
				onFocusOutside={(event) => event.preventDefault()}
			>
				{workspaceIds && (
					<CreateTicketForm workspaceIds={workspaceIds} onDone={close} />
				)}
			</DialogContent>
		</Dialog>
	);
}

function CreateTicketForm({
	workspaceIds,
	onDone,
}: {
	workspaceIds: string[];
	onDone: () => void;
}) {
	const ticketActions = useTicketActions();
	const [name, setName] = useState("");
	const [jiraKey, setJiraKey] = useState("");
	const [submitting, setSubmitting] = useState(false);
	const canSubmit = name.trim().length > 0 && !submitting;

	const submit = async () => {
		if (!canSubmit) return;
		setSubmitting(true);
		const created = await ticketActions.create({
			workspaceIds,
			name: name.trim(),
			jiraKey: jiraKey.trim() || null,
		});
		setSubmitting(false);
		if (created) onDone();
	};

	return (
		<form
			onSubmit={(e) => {
				e.preventDefault();
				void submit();
			}}
			className="space-y-4"
		>
			<DialogHeader>
				<DialogTitle>New ticket</DialogTitle>
				<DialogDescription>
					Group{" "}
					{workspaceIds.length === 1 ? "this worktree" : "these worktrees"}{" "}
					under a ticket.
				</DialogDescription>
			</DialogHeader>
			<div className="space-y-3">
				<div className="space-y-1">
					<Label htmlFor="ticket-name" className="text-xs">
						Name
					</Label>
					<Input
						id="ticket-name"
						autoFocus
						value={name}
						onChange={(e) => setName(e.target.value)}
						placeholder="Ticket name"
					/>
				</div>
				<div className="space-y-1">
					<Label htmlFor="ticket-jira" className="text-xs">
						Jira number{" "}
						<span className="text-muted-foreground">(optional)</span>
					</Label>
					<Input
						id="ticket-jira"
						value={jiraKey}
						onChange={(e) => setJiraKey(e.target.value)}
						placeholder="ABC-123"
					/>
				</div>
			</div>
			<DialogFooter>
				<Button type="button" variant="ghost" size="sm" onClick={onDone}>
					Cancel
				</Button>
				<Button type="submit" size="sm" disabled={!canSubmit}>
					Create ticket
				</Button>
			</DialogFooter>
		</form>
	);
}
