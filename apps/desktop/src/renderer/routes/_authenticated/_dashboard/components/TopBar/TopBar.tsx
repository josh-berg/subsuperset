import { cn } from "@superset/ui/utils";
import { useParams } from "@tanstack/react-router";
import { LuGitBranch } from "react-icons/lu";
import { electronTrpc } from "renderer/lib/electron-trpc";
import { SidebarControl } from "renderer/screens/main/components/SidebarControl";
import { useWorkspaceSidebarStore } from "renderer/stores/workspace-sidebar-state";
import { ClaudeCosts } from "./components/ClaudeCosts";
import { OpenInMenuButton } from "./components/OpenInMenuButton";
import { ResourceConsumption } from "./components/ResourceConsumption";
import { SessionsPanel } from "./components/SessionsPanel";
import { WindowControls } from "./components/WindowControls";

/** Drops a leading "[repo] " tag from a workspace name; the repo is already shown. */
function stripRepoPrefix(name: string): string {
	return name.replace(/^\[[^\]]+\]\s*/, "") || name;
}

export function TopBar() {
	const { data: platform } = electronTrpc.window.getPlatform.useQuery();
	const { workspaceId } = useParams({ strict: false });
	const { data: workspace } = electronTrpc.workspaces.get.useQuery(
		{ id: workspaceId ?? "" },
		{ enabled: !!workspaceId },
	);
	// Default to Mac layout while loading to avoid overlap with traffic lights
	const sidebarWidth = useWorkspaceSidebarStore((s) => s.width);
	const isMac = platform === undefined || platform === "darwin";

	return (
		<div className="drag gap-2 h-12 w-full flex items-center bg-canvas relative">
			{/* Left column: matches the sidebar width so the title lines up with the panels */}
			<div
				className="shrink-0 h-full"
				style={{
					width: `${sidebarWidth + 8}px`,
					minWidth: isMac ? "88px" : "16px",
				}}
			/>

			<div className="flex min-w-0 flex-1 items-center gap-2">
				{workspace && (
					<>
						{/* repo / workspace / branch, or project / repo / branch */}
						{(workspace.project?.parentName
							? [workspace.project.parentName, workspace.project.name]
							: [
									workspace.project?.name,
									// Only show the workspace name when it differs from the branch.
									stripRepoPrefix(workspace.name) !==
									(workspace.worktree?.branch ?? workspace.branch)
										? stripRepoPrefix(workspace.name)
										: undefined,
								]
						)
							.filter((part): part is string => !!part)
							.map((part, index) => (
								<span
									key={`${index}-${part}`}
									className="flex min-w-0 items-center gap-2"
								>
									{index > 0 && (
										<span className="text-muted-foreground/50">/</span>
									)}
									<span
										className={cn(
											"max-w-[240px] truncate text-sm",
											index === 0 ? "text-muted-foreground" : "font-semibold",
										)}
										title={part}
									>
										{part}
									</span>
								</span>
							))}
						{(workspace.worktree?.branch ?? workspace.branch) && (
							<>
								<span className="text-muted-foreground/50">/</span>
								<span className="flex min-w-0 max-w-[220px] items-center gap-1 rounded-lg border border-border bg-card/60 px-2 py-1 text-xs text-muted-foreground">
									<LuGitBranch className="size-3 shrink-0" />
									<span className="truncate">
										{workspace.worktree?.branch ?? workspace.branch}
									</span>
								</span>
							</>
						)}
					</>
				)}
			</div>

			<div className="flex items-center gap-1.5 h-full pr-4 shrink-0">
				<SessionsPanel />
				<ResourceConsumption />
				<ClaudeCosts />
				{workspace?.worktreePath ? (
					<OpenInMenuButton
						worktreePath={workspace.worktreePath}
						projectId={workspace.project?.id}
					/>
				) : null}
				{workspaceId && !workspace?.project?.isGitless && <SidebarControl />}
				{!isMac && <WindowControls />}
			</div>
		</div>
	);
}
