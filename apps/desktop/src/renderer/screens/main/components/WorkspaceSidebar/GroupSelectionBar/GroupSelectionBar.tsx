import { Button } from "@superset/ui/button";
import { LuTicket } from "react-icons/lu";
import { useTicketActions } from "renderer/react-query/workspaces";
import { useWorkspaceSelectionStore } from "renderer/stores/workspace-selection";

/**
 * Bar pinned to the bottom of the sidebar while workspaces are selected.
 * Command-click rows (in any repos) then group them as a ticket.
 */
export function GroupSelectionBar() {
	const selectedIds = useWorkspaceSelectionStore((s) => s.selectedIds);
	const clearSelection = useWorkspaceSelectionStore((s) => s.clearSelection);
	const ticketActions = useTicketActions();

	if (selectedIds.size === 0) return null;

	return (
		<div className="mx-2 mb-2 flex items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 shadow-md">
			<span className="flex-1 text-xs text-muted-foreground">
				{selectedIds.size} selected
			</span>
			<Button
				size="sm"
				variant="secondary"
				className="h-7 gap-1 text-xs"
				disabled={selectedIds.size < 2}
				onClick={() => {
					void ticketActions.group({ workspaceIds: [...selectedIds] });
					clearSelection();
				}}
			>
				<LuTicket className="size-3.5" />
				Group as ticket
			</Button>
			<Button
				size="sm"
				variant="ghost"
				className="h-7 text-xs"
				onClick={clearSelection}
			>
				Clear
			</Button>
		</div>
	);
}
