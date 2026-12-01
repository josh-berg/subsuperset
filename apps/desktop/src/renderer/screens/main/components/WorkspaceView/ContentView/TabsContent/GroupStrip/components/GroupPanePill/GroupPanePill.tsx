import {
	ContextMenu,
	ContextMenuContent,
	ContextMenuItem,
	ContextMenuTrigger,
} from "@subsuperset/ui/context-menu";
import { cn } from "@subsuperset/ui/utils";
import { GitCompare, SquareTerminal } from "lucide-react";
import { HiMiniXMark } from "react-icons/hi2";
import { LuColumns2 } from "react-icons/lu";
import claudeIcon from "renderer/assets/app-icons/preset-icons/claude.svg";
import { StatusIndicator } from "renderer/screens/main/components/StatusIndicator";
import type { Pane } from "renderer/stores/tabs/types";

interface GroupPanePillProps {
	pane: Pane;
	isFocused: boolean;
	isGroupActive: boolean;
	onSelect: () => void;
	onClose: () => void;
	onMoveToOwnTab: () => void;
}

export function GroupPanePill({
	pane,
	isFocused,
	isGroupActive,
	onSelect,
	onClose,
	onMoveToOwnTab,
}: GroupPanePillProps) {
	const isDiff =
		pane.type === "file-viewer" && pane.fileViewer?.viewMode === "diff";
	const label = pane.userTitle || pane.name || "Terminal";

	return (
		<ContextMenu>
			<ContextMenuTrigger asChild>
				<div className="group/pill relative min-w-0 flex-1">
					<button
						type="button"
						onClick={onSelect}
						onAuxClick={(e) => {
							if (e.button === 1) {
								e.preventDefault();
								onClose();
							}
						}}
						className={cn(
							"flex h-full w-full items-center gap-1.5 rounded-md pl-2 pr-6 text-sm transition-colors",
							isGroupActive && isFocused
								? "bg-accent/80 text-foreground"
								: isGroupActive
									? "text-foreground/80 hover:bg-accent/50"
									: "text-muted-foreground/70 hover:bg-accent/40 hover:text-muted-foreground",
						)}
					>
						{pane.runningClaude ? (
							<img
								src={claudeIcon}
								alt="Claude"
								className="size-3.5 shrink-0"
							/>
						) : isDiff ? (
							<GitCompare className="size-3.5 shrink-0" />
						) : (
							<SquareTerminal className="size-3.5 shrink-0" />
						)}
						<span className="flex-1 truncate text-left">{label}</span>
						{pane.status && pane.status !== "idle" && (
							<StatusIndicator status={pane.status} />
						)}
					</button>
					<button
						type="button"
						onClick={(e) => {
							e.stopPropagation();
							onClose();
						}}
						aria-label="Close pane"
						className="absolute right-1 top-1/2 hidden -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground group-hover/pill:block"
					>
						<HiMiniXMark className="size-3.5" />
					</button>
				</div>
			</ContextMenuTrigger>
			<ContextMenuContent>
				<ContextMenuItem onSelect={onMoveToOwnTab}>
					<LuColumns2 className="mr-2 size-4" />
					Move to its own tab
				</ContextMenuItem>
				<ContextMenuItem onSelect={onClose}>
					<HiMiniXMark className="mr-2 size-4" />
					Close pane
				</ContextMenuItem>
			</ContextMenuContent>
		</ContextMenu>
	);
}
