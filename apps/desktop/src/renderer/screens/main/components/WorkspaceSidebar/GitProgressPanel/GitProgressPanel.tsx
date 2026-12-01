import { cn } from "@subsuperset/ui/utils";
import { useEffect, useRef, useState } from "react";
import { LuArrowDown } from "react-icons/lu";
import { electronTrpc } from "renderer/lib/electron-trpc";

interface PullProgress {
	done: number;
	total: number;
	current?: { repoName: string; workspaceName: string };
}

/** How long the finished panel stays visible before hiding. */
const HIDE_AFTER_DONE_MS = 1200;

/**
 * Small status card above the footer while a pull runs (Pull All or a repo's
 * behind badge): the workspace being pulled now and a progress bar.
 */
export function GitProgressPanel() {
	const [progress, setProgress] = useState<PullProgress | null>(null);
	// The run being shown; events from overlapping runs are ignored so the
	// counter never jumps between batches.
	const activeRunId = useRef<string | null>(null);
	const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

	useEffect(
		() => () => {
			if (hideTimer.current) clearTimeout(hideTimer.current);
		},
		[],
	);

	electronTrpc.workspaces.onGitBatchProgress.useSubscription(undefined, {
		onData: (data) => {
			// Background fetches share this channel; only pulls are shown here.
			if (data.operation !== "pull" || data.total === 0) return;
			const runId = data.runId ?? "";
			if (activeRunId.current !== null && activeRunId.current !== runId) {
				return;
			}
			activeRunId.current = runId;
			if (hideTimer.current) clearTimeout(hideTimer.current);
			setProgress({
				done: data.done,
				total: data.total,
				current: data.current,
			});
			if (data.done >= data.total) {
				hideTimer.current = setTimeout(() => {
					activeRunId.current = null;
					setProgress(null);
				}, HIDE_AFTER_DONE_MS);
			}
		},
	});

	if (!progress) return null;

	const isDone = progress.done >= progress.total;
	const percent = Math.round((progress.done / progress.total) * 100);

	return (
		<div className="mx-2 mb-2 rounded-xl border border-border bg-card/60 px-3 py-2">
			<div className="flex items-center gap-2 text-xs">
				<LuArrowDown
					className={cn("size-3.5 shrink-0", isDone ? "text-ok" : "text-warn")}
				/>
				<span className="min-w-0 flex-1 truncate">
					{isDone ? (
						"Pull complete"
					) : progress.current ? (
						<>
							<span className="text-muted-foreground">Pulling </span>
							{progress.current.repoName}
							<span className="text-muted-foreground"> / </span>
							{progress.current.workspaceName}
						</>
					) : (
						"Pulling..."
					)}
				</span>
				<span className="shrink-0 tabular-nums text-muted-foreground">
					{progress.done}/{progress.total}
				</span>
			</div>
			<div className="mt-1.5 h-1 overflow-hidden rounded-full bg-muted">
				<div
					className={cn(
						"h-full rounded-full transition-[width] duration-300",
						isDone ? "bg-ok" : "bg-warn",
					)}
					style={{ width: `${percent}%` }}
				/>
			</div>
		</div>
	);
}
