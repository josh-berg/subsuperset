import { cn } from "@subsuperset/ui/utils";
import { useEffect, useRef, useState } from "react";
import {
	LuArrowDown,
	LuCheck,
	LuGitPullRequest,
	LuRefreshCw,
} from "react-icons/lu";
import { electronTrpc } from "renderer/lib/electron-trpc";

type Operation = "fetch" | "prs" | "pull";

interface OperationProgress {
	done: number;
	total: number;
	current?: { repoName: string; workspaceName?: string };
}

type RunProgress = Partial<Record<Operation, OperationProgress>>;

/** Rows are shown in the order the work happens. */
const OPERATIONS: Operation[] = ["fetch", "prs", "pull"];

const OPERATION_META: Record<
	Operation,
	{
		icon: typeof LuRefreshCw;
		running: string;
		done: string;
		/** Shown while the operation is running without a current target. */
		idle: string;
	}
> = {
	fetch: {
		icon: LuRefreshCw,
		running: "Fetching",
		done: "Fetched repos",
		idle: "Fetching repos",
	},
	prs: {
		icon: LuGitPullRequest,
		running: "Checking PRs",
		done: "Checked PRs",
		idle: "Checking PRs",
	},
	pull: {
		icon: LuArrowDown,
		running: "Pulling",
		done: "Pulled workspaces",
		idle: "Pulling",
	},
};

/**
 * How long the finished panel stays visible before hiding. Longer than the
 * gap between fetching and pulling, so the pull row joins the same panel
 * instead of the panel hiding and reappearing.
 */
const HIDE_AFTER_DONE_MS = 2000;

function isOperationDone(progress: OperationProgress): boolean {
	return progress.done >= progress.total;
}

/**
 * Status card that pops up from the divider above the footer while Pull All
 * (or a repo's behind badge) runs: one row per stage (fetching repos, checking
 * PRs, pulling) with its own count, ticking off as each finishes. Render
 * inside a `relative` wrapper around the footer.
 */
export function GitProgressPanel() {
	const [run, setRun] = useState<RunProgress>({});
	// The run being shown; events from overlapping runs are ignored so the
	// counters never jump between batches.
	const activeRunId = useRef<string | null>(null);
	const runRef = useRef<RunProgress>({});
	const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

	useEffect(
		() => () => {
			if (hideTimer.current) clearTimeout(hideTimer.current);
		},
		[],
	);

	electronTrpc.workspaces.onGitBatchProgress.useSubscription(undefined, {
		onData: (data) => {
			if (data.total === 0) return;
			// Background fetches and PR refreshes share this channel but carry no
			// runId; only show work the user started.
			if (data.operation !== "pull" && !data.runId) return;
			const runId = data.runId ?? "";
			if (activeRunId.current !== null && activeRunId.current !== runId) {
				return;
			}
			activeRunId.current = runId;
			if (hideTimer.current) clearTimeout(hideTimer.current);

			const next: RunProgress = {
				...runRef.current,
				[data.operation]: {
					done: data.done,
					total: data.total,
					current: data.current,
				},
			};
			runRef.current = next;
			setRun(next);

			const allDone = Object.values(next).every(isOperationDone);
			if (allDone) {
				hideTimer.current = setTimeout(() => {
					activeRunId.current = null;
					runRef.current = {};
					setRun({});
				}, HIDE_AFTER_DONE_MS);
			}
		},
	});

	const rows = OPERATIONS.flatMap((operation) => {
		const progress = run[operation];
		return progress ? [{ operation, progress }] : [];
	});
	if (rows.length === 0) return null;

	const totalWork = rows.reduce((sum, r) => sum + r.progress.total, 0);
	const totalDone = rows.reduce((sum, r) => sum + r.progress.done, 0);
	const allDone = rows.every((r) => isOperationDone(r.progress));
	const percent = Math.round((totalDone / totalWork) * 100);

	return (
		<div className="absolute inset-x-2 bottom-full z-10 mb-1 rounded-xl border border-border bg-popover px-3 py-2 shadow-md animate-in fade-in slide-in-from-bottom-2 duration-200">
			<div className="flex flex-col gap-1">
				{rows.map(({ operation, progress }) => {
					const meta = OPERATION_META[operation];
					const isDone = isOperationDone(progress);
					const Icon = isDone ? LuCheck : meta.icon;
					return (
						<div key={operation} className="flex items-center gap-2 text-xs">
							<Icon
								className={cn(
									"size-3.5 shrink-0",
									isDone ? "text-ok" : "text-warn",
								)}
							/>
							<span className="min-w-0 flex-1 truncate">
								{isDone ? (
									meta.done
								) : progress.current ? (
									<>
										<span className="text-muted-foreground">
											{meta.running}{" "}
										</span>
										{progress.current.repoName}
										{progress.current.workspaceName && (
											<>
												<span className="text-muted-foreground"> / </span>
												{progress.current.workspaceName}
											</>
										)}
									</>
								) : (
									<span className="text-muted-foreground">{meta.idle}…</span>
								)}
							</span>
							<span className="shrink-0 tabular-nums text-muted-foreground">
								{progress.done}/{progress.total}
							</span>
						</div>
					);
				})}
			</div>
			<div className="mt-1.5 h-1 overflow-hidden rounded-full bg-muted">
				<div
					className={cn(
						"h-full rounded-full transition-[width] duration-300",
						allDone ? "bg-ok" : "bg-warn",
					)}
					style={{ width: `${percent}%` }}
				/>
			</div>
		</div>
	);
}
