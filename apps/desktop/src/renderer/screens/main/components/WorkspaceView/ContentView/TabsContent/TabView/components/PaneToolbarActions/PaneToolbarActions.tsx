import { HiMiniXMark } from "react-icons/hi2";

interface PaneToolbarActionsProps {
	onClosePane: (e: React.MouseEvent) => void;
	leadingActions?: React.ReactNode;
	closeLabel?: string;
}

export function PaneToolbarActions({
	onClosePane,
	leadingActions,
	closeLabel = "Close pane",
}: PaneToolbarActionsProps) {
	return (
		<div className="flex items-center gap-0.5">
			{leadingActions}
			<button
				type="button"
				onClick={onClosePane}
				aria-label={closeLabel}
				className="rounded p-0.5 text-muted-foreground/60 transition-colors hover:text-muted-foreground"
			>
				<HiMiniXMark className="size-3.5" />
			</button>
		</div>
	);
}
