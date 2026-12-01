import type { ExternalApp } from "@subsuperset/local-db";
import { useParams } from "@tanstack/react-router";
import { useCallback, useMemo } from "react";
import type { IconType } from "react-icons";
import { BsTerminalPlus } from "react-icons/bs";
import { LuExternalLink, LuTrash2 } from "react-icons/lu";
import { getAppOption } from "renderer/components/OpenInExternalDropdown";
import { useHotkeyDisplay } from "renderer/hotkeys";
import { electronTrpc } from "renderer/lib/electron-trpc";
import { useWorkspaceDeleteHandler } from "renderer/react-query/workspaces";
import { DeleteWorkspaceDialog } from "renderer/screens/main/components/WorkspaceSidebar/WorkspaceListItem/components/DeleteWorkspaceDialog/DeleteWorkspaceDialog";
import { useTabsWithPresets } from "renderer/stores/tabs/useTabsWithPresets";
import { useTheme } from "renderer/stores/theme";
import subsupersetEmptyStateWordmark from "./assets/subsuperset-empty-state-wordmark.svg";
import { EmptyTabActionButton } from "./components/EmptyTabActionButton";

interface EmptyTabViewProps {
	defaultExternalApp?: ExternalApp | null;
	onOpenInApp: () => void;
}

interface EmptyTabAction {
	id: string;
	label: string;
	display: string[];
	icon: IconType;
	onClick: () => void;
}

export function EmptyTabView({
	defaultExternalApp,
	onOpenInApp,
}: EmptyTabViewProps) {
	const { workspaceId } = useParams({
		from: "/_authenticated/_dashboard/workspace/$workspaceId/",
	});
	const activeTheme = useTheme();

	const { data: workspace } = electronTrpc.workspaces.get.useQuery({
		id: workspaceId,
	});
	const { addTab } = useTabsWithPresets(workspace?.projectId);
	const { showDeleteDialog, setShowDeleteDialog, handleDeleteClick } =
		useWorkspaceDeleteHandler();

	const { keys: newGroupDisplay } = useHotkeyDisplay("NEW_GROUP");
	const { keys: openInAppDisplay } = useHotkeyDisplay("OPEN_IN_APP");
	const resolvedExternalApp: ExternalApp = defaultExternalApp ?? "cursor";

	const handleShowTerminal = useCallback(() => {
		addTab(workspaceId);
	}, [addTab, workspaceId]);

	const openInActionLabel = useMemo(() => {
		const appOption = getAppOption(resolvedExternalApp);
		const appName = appOption?.displayLabel ?? appOption?.label;
		return appName ? `Open in ${appName}` : null;
	}, [resolvedExternalApp]);

	const actions = useMemo<EmptyTabAction[]>(() => {
		const baseActions: EmptyTabAction[] = [
			{
				id: "terminal",
				label: "Open Terminal",
				display: newGroupDisplay,
				icon: BsTerminalPlus,
				onClick: handleShowTerminal,
			},
		];

		if (openInActionLabel) {
			baseActions.push({
				id: "open-in-app",
				label: openInActionLabel,
				display: openInAppDisplay,
				icon: LuExternalLink,
				onClick: onOpenInApp,
			});
		}

		return baseActions;
	}, [
		handleShowTerminal,
		newGroupDisplay,
		openInActionLabel,
		onOpenInApp,
		openInAppDisplay,
	]);

	return (
		<div className="flex h-full flex-1 items-center justify-center px-6 py-10">
			<div className="w-full max-w-xl">
				<div className="mb-7 flex items-center justify-center py-3">
					<img
						alt="Subsuperset"
						className={`h-10 w-auto select-none ${
							activeTheme?.type === "dark"
								? "opacity-85"
								: "brightness-0 opacity-75"
						}`}
						draggable={false}
						src={subsupersetEmptyStateWordmark}
					/>
				</div>
				<div className="mx-auto grid w-full max-w-md gap-0.5">
					{actions.map((action) => (
						<EmptyTabActionButton
							key={action.id}
							display={action.display}
							icon={action.icon}
							label={action.label}
							onClick={action.onClick}
						/>
					))}
				</div>
				{workspace && (
					<button
						type="button"
						className="mx-auto mt-6 flex items-center gap-1 text-xs text-muted-foreground/50 transition-colors hover:text-muted-foreground"
						onClick={handleDeleteClick}
					>
						<LuTrash2 className="size-3" />
						Delete workspace
					</button>
				)}
			</div>
			{workspace && (
				<DeleteWorkspaceDialog
					workspaceId={workspaceId}
					workspaceName={workspace.name}
					workspaceType={workspace.type}
					open={showDeleteDialog}
					onOpenChange={setShowDeleteDialog}
				/>
			)}
		</div>
	);
}
