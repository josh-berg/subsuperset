import { Button } from "@subsuperset/ui/button";
import {
	Popover,
	PopoverContent,
	PopoverTrigger,
} from "@subsuperset/ui/popover";
import { useParams } from "@tanstack/react-router";
import { useMemo } from "react";
import { VscCheck, VscFile, VscGitPullRequest } from "react-icons/vsc";
import { electronTrpc } from "renderer/lib/electron-trpc";
import { getGitHubStatusQueryPolicy } from "renderer/lib/githubQueryPolicy";
import { useGitChangesStatus } from "renderer/screens/main/hooks/useGitChangesStatus";
import { useWorkspaceGitSummary } from "../../../../WorkspaceSidebar/hooks/useWorkspaceGitSummary";
import { DiffBlocks } from "../../../../WorkspaceSidebar/WorkspaceListItem/components/DiffBlocks";
import { CommitInput } from "../../../RightSidebar/ChangesView/components/CommitInput";
import { FetchPushPullBar } from "../../../RightSidebar/ChangesView/components/FetchPushPullBar";
import {
	getPRActionState,
	shouldAutoCreatePRAfterPublish,
} from "../../../RightSidebar/ChangesView/utils";

export function CollapsedGitActions() {
	const { workspaceId } = useParams({ strict: false });
	const { data: workspace } = electronTrpc.workspaces.get.useQuery(
		{ id: workspaceId ?? "" },
		{ enabled: !!workspaceId },
	);
	const worktreePath = workspace?.worktreePath;

	const { status, branchData, refetch } = useGitChangesStatus({
		worktreePath,
		refetchInterval: 2500,
		refetchOnWindowFocus: true,
	});

	const { data: githubStatus, refetch: refetchGithubStatus } =
		electronTrpc.workspaces.getGitHubStatus.useQuery(
			{ workspaceId: workspaceId ?? "" },
			getGitHubStatusQueryPolicy("changes-sidebar", {
				hasWorkspaceId: !!workspaceId,
				isActive: true,
			}),
		);

	const gitSummary = useWorkspaceGitSummary(workspaceId);

	const {
		fileCount,
		additions: localAdditions,
		deletions: localDeletions,
		pathsToStage,
	} = useMemo(() => {
		const staged = status?.staged ?? [];
		const toStage = [...(status?.unstaged ?? []), ...(status?.untracked ?? [])];
		const all = [...staged, ...toStage];
		return {
			fileCount: all.length,
			additions: all.reduce((sum, f) => sum + f.additions, 0),
			deletions: all.reduce((sum, f) => sum + f.deletions, 0),
			pathsToStage: toStage.map((f) => f.path),
		};
	}, [status?.staged, status?.unstaged, status?.untracked]);

	if (!worktreePath || !status) return null;

	const additions = gitSummary?.additions ?? localAdditions;
	const deletions = gitSummary?.deletions ?? localDeletions;

	const handleRefresh = () => {
		refetch();
		refetchGithubStatus();
	};

	const defaultBranch = branchData?.defaultBranch ?? status.defaultBranch ?? "";
	const isDefaultBranch = status.branch === defaultBranch;
	const hasExistingPR = !!githubStatus?.pr;
	const hasGitHubRepo = !!githubStatus?.repoUrl;
	const { canCreatePR } = getPRActionState({
		hasRepo: hasGitHubRepo,
		hasExistingPR,
		hasUpstream: status.hasUpstream,
		pushCount: status.pushCount,
		pullCount: status.pullCount,
		isDefaultBranch,
	});

	return (
		<div className="flex h-full shrink-0 items-center gap-1.5 px-2.5 text-xs">
			{fileCount > 0 && (
				<span
					className="flex items-center gap-1 text-muted-foreground tabular-nums"
					title={`${fileCount} changed ${fileCount === 1 ? "file" : "files"}`}
				>
					<VscFile className="size-3.5" />
					{fileCount}
				</span>
			)}
			{fileCount > 0 && (
				<span className="mx-0.5 h-4 w-px bg-muted-foreground/40" aria-hidden />
			)}
			<DiffBlocks additions={additions} deletions={deletions} />
			{fileCount > 0 && (
				<span className="mx-0.5 h-4 w-px bg-muted-foreground/40" aria-hidden />
			)}
			<Popover>
				<PopoverTrigger asChild>
					<Button
						variant="secondary"
						size="sm"
						className="h-6 gap-1 px-2 text-xs"
						disabled={fileCount === 0}
					>
						<VscCheck className="size-3.5" />
						Commit
					</Button>
				</PopoverTrigger>
				<PopoverContent align="end" className="w-72 p-0">
					<CommitInput
						worktreePath={worktreePath}
						hasChangesToCommit={fileCount > 0}
						filesToStage={pathsToStage}
						filesToUnstage={[]}
						hasUpstream={status.hasUpstream}
						pullRequest={githubStatus?.pr ?? null}
						canCreatePR={canCreatePR}
						shouldAutoCreatePRAfterPublish={
							hasGitHubRepo &&
							shouldAutoCreatePRAfterPublish({
								hasExistingPR,
								isDefaultBranch,
							})
						}
						onRefresh={handleRefresh}
					/>
				</PopoverContent>
			</Popover>
			<FetchPushPullBar
				compact
				worktreePath={worktreePath}
				pullCount={status.pullCount}
				pushCount={status.pushCount}
				hasUpstream={status.hasUpstream}
				onRefresh={handleRefresh}
			/>
			{githubStatus?.pr && (
				<Button
					variant="secondary"
					size="sm"
					className="h-6 gap-1 px-2 text-xs"
					title="Open pull request"
					onClick={() => window.open(githubStatus.pr?.url, "_blank")}
				>
					<VscGitPullRequest className="size-3.5" />
					<span className="tabular-nums">#{githubStatus.pr.number}</span>
				</Button>
			)}
		</div>
	);
}
