import {
	CommandDialog,
	CommandEmpty,
	CommandInput,
	CommandItem,
	CommandList,
} from "@subsuperset/ui/command";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { LuSearch } from "react-icons/lu";
import { useHotkey, useHotkeyDisplay } from "renderer/hotkeys";
import { navigateToWorkspace } from "renderer/routes/_authenticated/_dashboard/utils/workspace-navigation";
import { useTabsStore } from "renderer/stores/tabs/store";

export interface JumpTarget {
	id: string;
	name: string;
	projectName: string;
}

/**
 * Pinned search field under the sidebar tabs. Opens a filterable list of every
 * workspace; choosing one navigates to it.
 */
export function JumpToWorkspace({ targets }: { targets: JumpTarget[] }) {
	const [open, setOpen] = useState(false);
	const navigate = useNavigate();
	const clearWorkspaceAttentionStatus = useTabsStore(
		(s) => s.clearWorkspaceAttentionStatus,
	);

	useHotkey("JUMP_TO_WORKSPACE_SEARCH", () => setOpen(true));
	const shortcut = useHotkeyDisplay("JUMP_TO_WORKSPACE_SEARCH").text;

	return (
		<>
			<button
				type="button"
				onClick={() => setOpen(true)}
				className="mx-2 mb-2 flex items-center gap-2 rounded-xl border border-border bg-card/60 px-3 py-2 text-left text-sm text-muted-foreground transition-colors hover:text-foreground"
			>
				<LuSearch className="size-3.5 shrink-0" />
				<span className="flex-1 truncate">Jump to workspace</span>
				<span className="shrink-0 text-xs opacity-70">{shortcut}</span>
			</button>
			<CommandDialog open={open} onOpenChange={setOpen}>
				<CommandInput placeholder="Jump to workspace..." />
				<CommandList>
					<CommandEmpty>No workspaces found.</CommandEmpty>
					{targets.map((target) => (
						<CommandItem
							key={target.id}
							value={`${target.projectName} ${target.name} ${target.id}`}
							onSelect={() => {
								setOpen(false);
								clearWorkspaceAttentionStatus(target.id);
								navigateToWorkspace(target.id, navigate);
							}}
						>
							<span className="truncate">{target.name}</span>
							<span className="ml-auto text-xs text-muted-foreground">
								{target.projectName}
							</span>
						</CommandItem>
					))}
				</CommandList>
			</CommandDialog>
		</>
	);
}
