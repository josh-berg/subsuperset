import { useParams } from "@tanstack/react-router";
import { LuGitBranch } from "react-icons/lu";
import { electronTrpc } from "renderer/lib/electron-trpc";
import { SidebarControl } from "renderer/screens/main/components/SidebarControl";
import { ClaudeCosts } from "./components/ClaudeCosts";
import { OpenInMenuButton } from "./components/OpenInMenuButton";
import { ResourceConsumption } from "./components/ResourceConsumption";
import { SessionsPanel } from "./components/SessionsPanel";
import { SidebarToggle } from "./components/SidebarToggle";
import { WindowControls } from "./components/WindowControls";

export function TopBar() {
	const { data: platform } = electronTrpc.window.getPlatform.useQuery();
	const { workspaceId } = useParams({ strict: false });
	const { data: workspace } = electronTrpc.workspaces.get.useQuery(
		{ id: workspaceId ?? "" },
		{ enabled: !!workspaceId },
	);
	// Default to Mac layout while loading to avoid overlap with traffic lights
	const isMac = platform === undefined || platform === "darwin";

	return (
		<div className="drag gap-2 h-12 w-full flex items-center justify-between bg-canvas relative">
			<div
				className="flex items-center gap-1.5 h-full"
				style={{
					paddingLeft: isMac ? "88px" : "16px",
				}}
			>
				<SidebarToggle />
				{workspace && (
					<div className="flex min-w-0 items-center gap-2 pl-1">
						<span
							className="max-w-[240px] truncate text-sm font-semibold"
							title={workspace.name}
						>
							{workspace.name}
						</span>
						{(workspace.worktree?.branch ?? workspace.branch) && (
							<span className="flex max-w-[200px] items-center gap-1 rounded-md border border-border bg-card px-1.5 py-0.5 text-xs text-muted-foreground">
								<LuGitBranch className="size-3 shrink-0" />
								<span className="truncate">
									{workspace.worktree?.branch ?? workspace.branch}
								</span>
							</span>
						)}
					</div>
				)}
				<SessionsPanel />
				<ResourceConsumption />
				<ClaudeCosts />
			</div>

			<div className="flex items-center gap-3 h-full pr-4 shrink-0">
				{workspace?.worktreePath ? (
					<OpenInMenuButton
						worktreePath={workspace.worktreePath}
						branch={workspace.worktree?.branch}
						projectId={workspace.project?.id}
					/>
				) : null}
				{workspaceId && !workspace?.project?.isGitless && <SidebarControl />}
				{!isMac && <WindowControls />}
			</div>
		</div>
	);
}
