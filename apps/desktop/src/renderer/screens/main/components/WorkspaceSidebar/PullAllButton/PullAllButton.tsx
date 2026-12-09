import { toast } from "@subsuperset/ui/sonner";
import {
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from "@subsuperset/ui/tooltip";
import { cn } from "@subsuperset/ui/utils";
import { useRef, useState } from "react";
import { LuArrowDown, LuLoaderCircle, LuRefreshCw } from "react-icons/lu";
import { electronTrpc } from "renderer/lib/electron-trpc";
import { STROKE_WIDTH } from "../constants";
import { describePullSkips, type PullSkip } from "./utils/describePullSkips";

interface GitBatchProgress {
	operation: "pull" | "fetch" | "prs";
	done: number;
	total: number;
}

export interface GitWorkspaceRef {
	workspaceId: string;
	repoName: string;
	branch: string;
}

interface PullAllButtonProps {
	isCollapsed?: boolean;
	/** Git-backed workspaces across every project, for the "needs pull" list/count. */
	gitWorkspaces: GitWorkspaceRef[];
}

const MAX_TOOLTIP_NAMES = 8;

/** Server-side cap on workspace ids per batched request. */
const MAX_BATCH_IDS = 500;

const TOOLTIP_THEME_CLASSES =
	"bg-popover text-popover-foreground border shadow-md";

interface RepoGroup {
	repoName: string;
	branches: string[];
}

function groupByRepo(workspaces: GitWorkspaceRef[]): RepoGroup[] {
	const groups: RepoGroup[] = [];
	const groupsByRepo = new Map<string, RepoGroup>();
	for (const w of workspaces) {
		let group = groupsByRepo.get(w.repoName);
		if (!group) {
			group = { repoName: w.repoName, branches: [] };
			groupsByRepo.set(w.repoName, group);
			groups.push(group);
		}
		if (w.branch) group.branches.push(w.branch);
	}
	return groups;
}

export function summarizePull({
	pulled,
	skipped,
}: {
	pulled: string[];
	skipped: unknown[];
}): { message: string; hasSkips: boolean } {
	const pulledCount = pulled.length;
	const skippedCount = skipped.length;

	if (pulledCount === 0 && skippedCount === 0) {
		return { message: "Everything already up to date", hasSkips: false };
	}
	if (skippedCount === 0) {
		return {
			message: `Pulled ${pulledCount} workspace${pulledCount === 1 ? "" : "s"}`,
			hasSkips: false,
		};
	}
	if (pulledCount === 0) {
		return {
			message: `Nothing to pull — ${skippedCount} workspace${skippedCount === 1 ? "" : "s"} skipped (local changes or conflicts)`,
			hasSkips: true,
		};
	}
	return {
		message: `Pulled ${pulledCount}, skipped ${skippedCount} (local changes or conflicts)`,
		hasSkips: true,
	};
}

/**
 * Surfaces problems from a pull batch. Success is shown by the progress panel,
 * so this only toasts when something was skipped, listing which and why.
 */
export function showPullSummary(result: {
	pulled: string[];
	skipped: PullSkip[];
}) {
	const { message, hasSkips } = summarizePull(result);
	if (!hasSkips) return;
	toast.warning(message, {
		description: describePullSkips(result.skipped),
		classNames: { description: "whitespace-pre-line" },
	});
}

export function PullAllButton({
	isCollapsed = false,
	gitWorkspaces,
}: PullAllButtonProps) {
	const utils = electronTrpc.useUtils();

	const { data: aheadBehindBatch } =
		electronTrpc.workspaces.getAheadBehindBatch.useQuery(
			{ workspaceIds: gitWorkspaces.map((w) => w.workspaceId) },
			{ enabled: gitWorkspaces.length > 0 },
		);

	const invalidateGitStatus = () => {
		utils.workspaces.getAheadBehind.invalidate();
		utils.workspaces.getAheadBehindBatch.invalidate();
		utils.workspaces.getSidebarStatusBatch.invalidate();
	};

	const pullAll = electronTrpc.workspaces.pullAllWorkspaces.useMutation({
		onSuccess: showPullSummary,
		onError: (error) => toast.error(`Pull all failed: ${error.message}`),
	});

	const fetchAll = electronTrpc.workspaces.autoFetchStaleWorkspaces.useMutation(
		{
			onError: (error) => toast.error(`Fetch all failed: ${error.message}`),
		},
	);

	const refreshPrs =
		electronTrpc.workspaces.refreshGitHubStatusBatch.useMutation();

	// Which phase of the refresh is running, so the progress filter below only
	// accepts events for the operation we triggered. Tracked separately from the
	// query-derived `mode` so a background auto-fetch invalidating
	// `getAheadBehindBatch` mid-run can't flip which operation we think is running.
	const [activeOperation, setActiveOperation] = useState<
		"pull" | "fetch" | null
	>(null);
	const [isRefreshing, setIsRefreshing] = useState(false);
	const activeOperationRef = useRef(activeOperation);
	activeOperationRef.current = activeOperation;

	const runIdRef = useRef<string | null>(null);
	const [progress, setProgress] = useState<GitBatchProgress | null>(null);
	electronTrpc.workspaces.onGitBatchProgress.useSubscription(undefined, {
		// The progress emitter is shared with the background auto-fetch poller,
		// so only accept events for the operation we ourselves triggered.
		onData: (data) => {
			// Only our own run: the background auto-fetch emits on this channel too.
			if (
				data.operation === activeOperationRef.current &&
				data.runId === runIdRef.current
			) {
				setProgress(data);
			}
		},
	});

	if (gitWorkspaces.length === 0) {
		return null;
	}

	const needsPullWorkspaces = aheadBehindBatch
		? gitWorkspaces.filter(
				(w) => (aheadBehindBatch[w.workspaceId]?.behind ?? 0) > 0,
			)
		: [];
	const needsPullCount = needsPullWorkspaces.length;
	const mode = needsPullCount > 0 ? "pull" : "fetch";

	const isPending = isRefreshing;
	const allWorkspaceIds = gitWorkspaces.map((w) => w.workspaceId);

	// One click refreshes everything the sidebar shows: fetch every repo (and
	// re-check PR state, e.g. merged or closed, in parallel), then pull whatever
	// is now behind, then re-read all git state.
	const handleClick = async () => {
		setProgress(null);
		setIsRefreshing(true);
		const runId = crypto.randomUUID();
		runIdRef.current = runId;
		try {
			setActiveOperation("fetch");
			const prRefresh = refreshPrs
				.mutateAsync({
					workspaceIds: allWorkspaceIds.slice(0, MAX_BATCH_IDS),
					runId,
				})
				.catch(() => null);
			await fetchAll.mutateAsync({ staleMs: 0, runId }).catch(() => null);

			// Behind counts are only accurate after the fetch, so re-read them
			// rather than trusting the cached query used for the badge.
			const fresh = await utils.workspaces.getAheadBehindBatch
				.fetch({ workspaceIds: allWorkspaceIds }, { staleTime: 0 })
				.catch(() => null);
			const behindIds = fresh
				? allWorkspaceIds.filter((id) => (fresh[id]?.behind ?? 0) > 0)
				: [];

			if (behindIds.length > 0) {
				setActiveOperation("pull");
				await pullAll
					.mutateAsync({ workspaceIds: behindIds, runId })
					.catch(() => null);
			}
			await prRefresh;
		} finally {
			setActiveOperation(null);
			setIsRefreshing(false);
			invalidateGitStatus();
			utils.changes.getStatus.invalidate();
		}
	};

	const Icon = isPending
		? LuLoaderCircle
		: mode === "pull"
			? LuArrowDown
			: LuRefreshCw;

	const showProgress =
		activeOperation !== null &&
		progress !== null &&
		progress.operation === activeOperation &&
		progress.total > 0;
	const _progressText = showProgress
		? `${activeOperation === "pull" ? "Pulling" : "Fetching"} ${progress?.done}/${progress?.total}`
		: null;

	const displayedWorkspaces = needsPullWorkspaces.slice(0, MAX_TOOLTIP_NAMES);
	const remainingCount = needsPullCount - displayedWorkspaces.length;
	const repoGroups = groupByRepo(displayedWorkspaces);

	// Progress is shown in the panel above the footer, not in a hover tooltip.
	const tooltipContent = isPending ? null : mode === "pull" ? (
		<TooltipContent
			side={isCollapsed ? "right" : "bottom"}
			className={cn("flex flex-col gap-1.5 max-w-72", TOOLTIP_THEME_CLASSES)}
			arrowClassName="bg-popover fill-popover"
		>
			<span className="font-medium">
				{needsPullCount} workspace{needsPullCount === 1 ? "" : "s"} need
				{needsPullCount === 1 ? "s" : ""} pulling
			</span>
			<div className="flex flex-col gap-1">
				{repoGroups.map((g) => (
					<div key={g.repoName} className="flex flex-col">
						<span className="text-xs font-medium truncate">{g.repoName}</span>
						{g.branches.map((branch) => (
							<span
								key={branch}
								className="text-xs text-muted-foreground truncate pl-3"
							>
								{branch}
							</span>
						))}
					</div>
				))}
			</div>
			{remainingCount > 0 && (
				<span className="text-xs text-muted-foreground">
					+{remainingCount} more
				</span>
			)}
		</TooltipContent>
	) : (
		<TooltipContent
			side={isCollapsed ? "right" : "bottom"}
			className={cn(TOOLTIP_THEME_CLASSES)}
			arrowClassName="bg-popover fill-popover"
		>
			Fetch, pull and refresh PR status for everything
		</TooltipContent>
	);

	return (
		<Tooltip delayDuration={300}>
			<TooltipTrigger asChild>
				<button
					type="button"
					onClick={handleClick}
					disabled={isPending}
					className="group relative flex items-center justify-center size-9 rounded-xl border border-border bg-card/60 hover:bg-accent/50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
				>
					<Icon
						className={cn(
							"size-4 text-foreground/70",
							isPending && "animate-spin",
						)}
						strokeWidth={STROKE_WIDTH}
					/>
					{mode === "pull" && (
						<span className="absolute -top-1 -right-1 flex items-center justify-center min-w-3.5 h-3.5 px-0.5 rounded-full bg-amber-400 text-background text-[9px] font-semibold leading-none tabular-nums">
							{needsPullCount}
						</span>
					)}
				</button>
			</TooltipTrigger>
			{tooltipContent}
		</Tooltip>
	);
}
