import {
	ContextMenu,
	ContextMenuContent,
	ContextMenuItem,
	ContextMenuSeparator,
	ContextMenuSub,
	ContextMenuSubContent,
	ContextMenuSubTrigger,
	ContextMenuTrigger,
} from "@subsuperset/ui/context-menu";
import { toast } from "@subsuperset/ui/sonner";
import {
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from "@subsuperset/ui/tooltip";
import { cn } from "@subsuperset/ui/utils";
import { useNavigate, useParams } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { HiChevronDown, HiMiniPlus } from "react-icons/hi2";
import {
	LuArrowDown,
	LuCaseSensitive,
	LuFolderOpen,
	LuImage,
	LuImageOff,
	LuListPlus,
	LuLoader,
	LuPalette,
	LuPencil,
	LuSettings,
	LuX,
} from "react-icons/lu";
import { ColorSelector } from "renderer/components/ColorSelector";
import { electronTrpc } from "renderer/lib/electron-trpc";
import { useUpdateProject } from "renderer/react-query/projects/useUpdateProject";
import { navigateToWorkspace } from "renderer/routes/_authenticated/_dashboard/utils/workspace-navigation";
import { useProjectRename } from "renderer/screens/main/hooks/useProjectRename";
import { STROKE_WIDTH } from "../constants";
import { summarizePull } from "../PullAllButton";
import { RenameInput } from "../RenameInput";
import { RunningTabCounts } from "../RunningTabCounts";
import { CloseProjectDialog } from "./CloseProjectDialog";
import { ProjectThumbnail } from "./ProjectThumbnail";
import { SetAbbreviationDialog } from "./SetAbbreviationDialog";
import { getRepoRailColor, isCustomColor } from "./utils/projectColor";

interface ProjectHeaderProps {
	projectId: string;
	projectName: string;
	projectColor: string;
	mainRepoPath: string;
	hideImage: boolean;
	iconUrl: string | null;
	iconLetter: string | null;
	isGitless: boolean;
	isFeatureProject?: boolean;
	/** Whether the project section is collapsed (workspaces hidden) */
	isCollapsed: boolean;
	/** Draw a line from the chevron down into the repo rail below. */
	showRailConnector?: boolean;
	/** Whether the sidebar is in collapsed mode (icon-only view) */
	isSidebarCollapsed?: boolean;
	onToggleCollapse: () => void;
	workspaceCount: number;
	/** All workspace ids in this project, for aggregate running-tab counts. */
	workspaceIds: string[];
	/**
	 * Git-backed workspace ids to monitor for an aggregate "needs pull" badge.
	 * For feature projects these are the child repo workspaces; for single-repo
	 * projects they are the project's own workspaces.
	 */
	gitWorkspaceIds: string[];
	onNewWorkspace: () => void;
	onDeletingChange?: (isDeleting: boolean) => void;
}

export function ProjectHeader({
	projectId,
	projectName,
	projectColor,
	mainRepoPath,
	hideImage,
	iconUrl,
	iconLetter,
	isGitless,
	isFeatureProject = false,
	isCollapsed,
	showRailConnector = false,
	isSidebarCollapsed = false,
	onToggleCollapse,
	workspaceCount,
	workspaceIds,
	gitWorkspaceIds,
	onNewWorkspace,
	onDeletingChange,
}: ProjectHeaderProps) {
	const utils = electronTrpc.useUtils();

	// Show the aggregate badge for feature projects always, and for single-repo
	// projects only while collapsed (expanded, the per-workspace rows show it).
	const behindBadgeEnabled =
		gitWorkspaceIds.length > 0 && (isFeatureProject || isCollapsed);
	const { data: aheadBehindBatch } =
		electronTrpc.workspaces.getAheadBehindBatch.useQuery(
			{ workspaceIds: gitWorkspaceIds },
			{ enabled: behindBadgeEnabled },
		);
	const reposBehind = aheadBehindBatch
		? Object.values(aheadBehindBatch).filter((c) => c.behind > 0).length
		: 0;
	const showBehindBadge = behindBadgeEnabled && reposBehind > 0;
	const behindWorkspaceIds = aheadBehindBatch
		? Object.entries(aheadBehindBatch)
				.filter(([, counts]) => counts.behind > 0)
				.map(([workspaceId]) => workspaceId)
		: [];
	const pullBehind = electronTrpc.workspaces.pullAllWorkspaces.useMutation({
		onSuccess: (result) => {
			utils.workspaces.getAheadBehind.invalidate();
			utils.workspaces.getAheadBehindBatch.invalidate();
			utils.workspaces.getSidebarStatusBatch.invalidate();
			utils.changes.getStatus.invalidate();
			const { message, hasSkips } = summarizePull(result);
			// Success is shown by the progress panel; only surface problems.
			if (hasSkips) toast.warning(message);
		},
		onError: (error) => toast.error(`Pull failed: ${error.message}`),
	});
	const navigate = useNavigate();
	const params = useParams({ strict: false }) as { workspaceId?: string };
	const [isCloseDialogOpen, setIsCloseDialogOpen] = useState(false);
	const [isAbbreviationDialogOpen, setIsAbbreviationDialogOpen] =
		useState(false);
	const rename = useProjectRename(projectId, projectName);

	const closeProject = electronTrpc.projects.close.useMutation({
		onMutate: async ({ id }) => {
			let shouldNavigate = false;

			if (params.workspaceId) {
				try {
					const currentWorkspace = await utils.workspaces.get.fetch({
						id: params.workspaceId,
					});
					shouldNavigate = currentWorkspace?.projectId === id;
				} catch (error) {
					console.warn(
						"[ProjectHeader] Failed to resolve current workspace before closing project",
						error,
					);
				}
			}

			return { shouldNavigate };
		},
		onSuccess: async (data, { id }, context) => {
			utils.workspaces.getAllGrouped.invalidate();
			utils.projects.getRecents.invalidate();

			if (context?.shouldNavigate) {
				const groups = await utils.workspaces.getAllGrouped.fetch();
				const otherWorkspace = groups
					.flatMap((group) => group.workspaces)
					.find((w) => w.projectId !== id);

				if (otherWorkspace) {
					navigateToWorkspace(otherWorkspace.id, navigate);
				} else {
					navigate({ to: "/workspace" });
				}
			}

			if (data.terminalWarning) {
				toast.warning(data.terminalWarning);
			}
		},
		onError: (error) => {
			toast.error(`Failed to close project: ${error.message}`);
		},
	});

	useEffect(() => {
		onDeletingChange?.(closeProject.isPending);
	}, [closeProject.isPending, onDeletingChange]);

	const openInFinder = electronTrpc.external.openInFinder.useMutation({
		onError: (error) => toast.error(`Failed to open: ${error.message}`),
	});

	const handleCloseProject = () => {
		setIsCloseDialogOpen(true);
	};

	const handleConfirmClose = ({
		deleteFromDisk,
	}: {
		deleteFromDisk: boolean;
	}) => {
		closeProject.mutate({ id: projectId, deleteFromDisk });
	};

	const handleOpenInFinder = () => {
		openInFinder.mutate(mainRepoPath);
	};

	const handleOpenSettings = () => {
		navigate({ to: "/settings/project/$projectId", params: { projectId } });
	};

	const updateProject = useUpdateProject({
		onError: (error) => toast.error(`Failed to update color: ${error.message}`),
	});

	const handleColorChange = (color: string) => {
		updateProject.mutate({ id: projectId, patch: { color } });
	};

	const handleToggleImage = () => {
		updateProject.mutate({ id: projectId, patch: { hideImage: !hideImage } });
	};

	const handleSetAbbreviation = (abbreviation: string | null) => {
		updateProject.mutate({
			id: projectId,
			patch: { iconLetter: abbreviation },
		});
	};

	const createSection = electronTrpc.workspaces.createSection.useMutation({
		onSuccess: () => utils.workspaces.getAllGrouped.invalidate(),
		onError: (error) =>
			toast.error(`Failed to create section: ${error.message}`),
	});

	const handleNewSection = () => {
		createSection.mutate({ projectId, name: "New Section" });
	};

	const colorPickerSubmenu = (
		<ContextMenuSub>
			<ContextMenuSubTrigger>
				<LuPalette className="size-4 mr-2" strokeWidth={STROKE_WIDTH} />
				Set Color
			</ContextMenuSubTrigger>
			<ContextMenuSubContent className="w-40 max-h-80 overflow-y-auto">
				<ColorSelector
					variant="menu"
					selectedColor={projectColor}
					onSelectColor={handleColorChange}
				/>
			</ContextMenuSubContent>
		</ContextMenuSub>
	);

	const abbreviationMenuItem = (
		<ContextMenuItem onSelect={() => setIsAbbreviationDialogOpen(true)}>
			<LuCaseSensitive className="size-4 mr-2" strokeWidth={STROKE_WIDTH} />
			Set Icon…
		</ContextMenuItem>
	);

	if (isSidebarCollapsed) {
		if (closeProject.isPending) {
			return (
				<div className="relative flex items-center justify-center size-8 rounded-md opacity-50">
					<LuLoader className="size-4 text-muted-foreground animate-spin" />
				</div>
			);
		}

		return (
			<>
				<ContextMenu>
					<Tooltip delayDuration={300}>
						<ContextMenuTrigger asChild>
							<TooltipTrigger asChild>
								<button
									type="button"
									onClick={onToggleCollapse}
									className={cn(
										"relative flex items-center justify-center size-8 rounded-md",
										"hover:bg-muted/50 transition-colors",
									)}
								>
									<ProjectThumbnail
										projectId={projectId}
										projectName={projectName}
										projectColor={projectColor}
										iconUrl={iconUrl}
										iconLetter={iconLetter}
										hideImage={hideImage}
										isFeatureProject={isFeatureProject}
									/>
									{showBehindBadge && (
										<span className="absolute top-0 right-0 size-2 rounded-full bg-amber-400 ring-2 ring-background" />
									)}
								</button>
							</TooltipTrigger>
						</ContextMenuTrigger>
						<TooltipContent className="flex flex-col gap-0.5">
							<span className="font-medium">{projectName}</span>
							<span className="text-xs text-muted-foreground">
								{workspaceCount} workspace{workspaceCount !== 1 ? "s" : ""}
							</span>
							{showBehindBadge && (
								<span className="text-xs text-amber-400">
									{reposBehind} {isFeatureProject ? "repo" : "workspace"}
									{reposBehind === 1 ? "" : "s"} behind remote
								</span>
							)}
							<RunningTabCounts workspaceIds={workspaceIds} />
						</TooltipContent>
					</Tooltip>
					<ContextMenuContent>
						<ContextMenuItem onSelect={rename.startRename}>
							<LuPencil className="size-4 mr-2" strokeWidth={STROKE_WIDTH} />
							Rename
						</ContextMenuItem>
						<ContextMenuSeparator />
						<ContextMenuItem onSelect={handleOpenInFinder}>
							<LuFolderOpen
								className="size-4 mr-2"
								strokeWidth={STROKE_WIDTH}
							/>
							Open in Finder
						</ContextMenuItem>
						<ContextMenuItem onSelect={handleOpenSettings}>
							<LuSettings className="size-4 mr-2" strokeWidth={STROKE_WIDTH} />
							Project Settings
						</ContextMenuItem>
						{colorPickerSubmenu}
						{abbreviationMenuItem}
						<ContextMenuItem onSelect={handleNewSection}>
							<LuListPlus className="size-4 mr-2" strokeWidth={STROKE_WIDTH} />
							New Section
						</ContextMenuItem>
						<ContextMenuSeparator />
						<ContextMenuItem
							onSelect={handleCloseProject}
							disabled={closeProject.isPending}
							className="text-destructive focus:text-destructive"
						>
							<LuX
								className="size-4 mr-2 text-destructive"
								strokeWidth={STROKE_WIDTH}
							/>
							{closeProject.isPending ? "Closing..." : "Close Project"}
						</ContextMenuItem>
					</ContextMenuContent>
				</ContextMenu>

				<CloseProjectDialog
					projectId={projectId}
					projectName={projectName}
					workspaceCount={workspaceCount}
					mainRepoPath={mainRepoPath}
					isGitless={isGitless}
					isFeatureProject={isFeatureProject}
					open={isCloseDialogOpen}
					onOpenChange={setIsCloseDialogOpen}
					onConfirm={handleConfirmClose}
				/>
				<SetAbbreviationDialog
					open={isAbbreviationDialogOpen}
					onOpenChange={setIsAbbreviationDialogOpen}
					currentAbbreviation={iconLetter}
					onSetAbbreviation={handleSetAbbreviation}
				/>
			</>
		);
	}

	if (closeProject.isPending) {
		return (
			<div className="flex items-center w-full pl-3 pr-2 py-1.5 text-sm font-medium opacity-50 pointer-events-none">
				<div className="flex items-center gap-2 flex-1 min-w-0 py-0.5">
					<ProjectThumbnail
						projectId={projectId}
						projectName={projectName}
						projectColor={projectColor}
						hideImage={hideImage}
						iconUrl={iconUrl}
						iconLetter={iconLetter}
						isFeatureProject={isFeatureProject}
					/>
					<span className="truncate text-muted-foreground">Removing...</span>
				</div>
				<LuLoader className="size-3.5 text-muted-foreground animate-spin shrink-0 ml-1" />
			</div>
		);
	}

	return (
		<>
			<ContextMenu>
				<ContextMenuTrigger asChild>
					{/* biome-ignore lint/a11y/noStaticElementInteractions lint/a11y/useKeyWithClickEvents: row-wide click target; keyboard users toggle via the chevron button, whose click bubbles here */}
					<div
						onClick={() => {
							if (!rename.isRenaming) onToggleCollapse();
						}}
						className={cn(
							"relative flex cursor-pointer items-center w-full pl-2 pr-2 py-1.5 text-sm font-medium",
							"hover:bg-muted/50 transition-colors",
						)}
					>
						{showRailConnector && !isCollapsed && (
							<span
								aria-hidden
								className="pointer-events-none absolute left-[17px] top-[calc(50%+8px)] -bottom-3 w-0.5"
								style={{ backgroundColor: getRepoRailColor(projectColor) }}
							/>
						)}
						<button
							type="button"
							onContextMenu={(e) => e.stopPropagation()}
							aria-expanded={!isCollapsed}
							aria-label={isCollapsed ? "Expand" : "Collapse"}
							className="mr-1 flex size-5 shrink-0 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
						>
							<span
								className="flex size-4 items-center justify-center rounded-full border-2 bg-canvas transition-colors"
								style={{ borderColor: getRepoRailColor(projectColor) }}
							>
								<HiChevronDown
									className={cn(
										"size-2.5 transition-transform duration-150",
										isCollapsed && "-rotate-90",
									)}
									style={{
										color: isCustomColor(projectColor)
											? getRepoRailColor(projectColor)
											: "var(--muted-foreground)",
									}}
								/>
							</span>
						</button>
						<button
							type="button"
							tabIndex={-1}
							aria-hidden
							className="mr-2.5 flex shrink-0 cursor-pointer items-center"
						>
							<ProjectThumbnail
								projectId={projectId}
								projectName={projectName}
								projectColor={projectColor}
								hideImage={hideImage}
								iconUrl={iconUrl}
								iconLetter={iconLetter}
								isFeatureProject={isFeatureProject}
							/>
						</button>
						<div className="flex min-w-0 flex-1 items-center gap-2">
							{rename.isRenaming ? (
								<RenameInput
									value={rename.renameValue}
									onChange={rename.setRenameValue}
									onSubmit={rename.submitRename}
									onCancel={rename.cancelRename}
									className="h-6 px-1 py-0 text-sm -ml-1 font-medium bg-transparent border-none outline-none flex-1 min-w-0"
								/>
							) : (
								<button
									type="button"
									onDoubleClick={rename.startRename}
									className="flex min-w-0 shrink items-center gap-2 text-left cursor-pointer"
								>
									<span className="min-w-0 break-words">{projectName}</span>
									{isFeatureProject && (
										<span className="shrink-0 rounded border border-border px-1 text-[9px] font-normal uppercase leading-[14px] tracking-wider text-muted-foreground">
											project
										</span>
									)}
								</button>
							)}

							<div className="flex shrink-0 items-center gap-1.5 text-xs font-normal">
								<RunningTabCounts
									workspaceIds={workspaceIds}
									workspaceCount={workspaceCount}
								/>
								{showBehindBadge && (
									<Tooltip delayDuration={300}>
										<TooltipTrigger asChild>
											<button
												type="button"
												disabled={pullBehind.isPending}
												onClick={(e) => {
													e.stopPropagation();
													pullBehind.mutate({
														workspaceIds: behindWorkspaceIds,
														runId: crypto.randomUUID(),
													});
												}}
												aria-label={`Pull ${reposBehind} behind`}
												className="flex h-5 shrink-0 items-center gap-1 rounded-md border border-border px-1.5 text-[11px] text-warn tabular-nums transition-colors hover:bg-accent/50 disabled:opacity-60"
											>
												{pullBehind.isPending ? (
													<LuLoader className="size-3 animate-spin" />
												) : (
													<LuArrowDown className="size-3" />
												)}
												{reposBehind}
											</button>
										</TooltipTrigger>
										<TooltipContent side="bottom" sideOffset={4}>
											{reposBehind} {isFeatureProject ? "repo" : "workspace"}
											{reposBehind === 1 ? "" : "s"} behind remote. Click to
											pull.
										</TooltipContent>
									</Tooltip>
								)}
							</div>
						</div>

						{!isGitless && (
							<Tooltip delayDuration={500}>
								<TooltipTrigger asChild>
									<button
										type="button"
										onClick={(e) => {
											e.stopPropagation();
											onNewWorkspace();
										}}
										onContextMenu={(e) => e.stopPropagation()}
										aria-label="New workspace"
										className="ml-1 flex size-6 shrink-0 items-center justify-center rounded-md border border-border bg-card/60 text-foreground transition-colors hover:border-foreground/30 hover:bg-accent"
									>
										<HiMiniPlus className="size-4" />
									</button>
								</TooltipTrigger>
								<TooltipContent side="bottom" sideOffset={4}>
									New workspace
								</TooltipContent>
							</Tooltip>
						)}
					</div>
				</ContextMenuTrigger>
				<ContextMenuContent>
					<ContextMenuItem onSelect={rename.startRename}>
						<LuPencil className="size-4 mr-2" strokeWidth={STROKE_WIDTH} />
						Rename
					</ContextMenuItem>
					<ContextMenuSeparator />
					<ContextMenuItem onSelect={handleOpenInFinder}>
						<LuFolderOpen className="size-4 mr-2" strokeWidth={STROKE_WIDTH} />
						Open in Finder
					</ContextMenuItem>
					<ContextMenuItem onSelect={handleOpenSettings}>
						<LuSettings className="size-4 mr-2" strokeWidth={STROKE_WIDTH} />
						Project Settings
					</ContextMenuItem>
					{colorPickerSubmenu}
					{abbreviationMenuItem}
					<ContextMenuItem onSelect={handleToggleImage}>
						{hideImage ? (
							<LuImage className="size-4 mr-2" strokeWidth={STROKE_WIDTH} />
						) : (
							<LuImageOff className="size-4 mr-2" strokeWidth={STROKE_WIDTH} />
						)}
						{hideImage ? "Show Image" : "Hide Image"}
					</ContextMenuItem>
					<ContextMenuItem onSelect={handleNewSection}>
						<LuListPlus className="size-4 mr-2" strokeWidth={STROKE_WIDTH} />
						New Section
					</ContextMenuItem>
					<ContextMenuSeparator />
					<ContextMenuItem
						onSelect={handleCloseProject}
						disabled={closeProject.isPending}
						className="text-destructive focus:text-destructive"
					>
						<LuX
							className="size-4 mr-2 text-destructive"
							strokeWidth={STROKE_WIDTH}
						/>
						{closeProject.isPending ? "Closing..." : "Close Project"}
					</ContextMenuItem>
				</ContextMenuContent>
			</ContextMenu>

			<CloseProjectDialog
				projectId={projectId}
				projectName={projectName}
				workspaceCount={workspaceCount}
				mainRepoPath={mainRepoPath}
				isGitless={isGitless}
				isFeatureProject={isFeatureProject}
				open={isCloseDialogOpen}
				onOpenChange={setIsCloseDialogOpen}
				onConfirm={handleConfirmClose}
			/>
			<SetAbbreviationDialog
				open={isAbbreviationDialogOpen}
				onOpenChange={setIsAbbreviationDialogOpen}
				currentAbbreviation={iconLetter}
				onSetAbbreviation={handleSetAbbreviation}
			/>
		</>
	);
}
