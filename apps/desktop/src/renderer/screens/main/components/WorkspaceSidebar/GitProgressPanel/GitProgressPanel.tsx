import { cn } from "@subsuperset/ui/utils";
import { useEffect, useRef, useState } from "react";
import { LuArrowDown, LuRefreshCw } from "react-icons/lu";
import { electronTrpc } from "renderer/lib/electron-trpc";

interface PullProgress {
	operation: "pull" | "fetch";
	done: number;
	total: number;
	current?: { repoName: string; workspaceName?: string };
}

/** How long the finished panel stays visible before hiding. */
const HIDE_AFTER_DONE_MS = 1200;

/**
 * Status card that pops up from the divider above the footer while a pull or
 * fetch runs (Pull All, Fetch All, or a repo's behind badge): what is running
 * now and a progress bar. Render inside a `relative` wrapper around the footer.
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
			if (data.total === 0) return;
			// Background auto-fetches share this channel but carry no runId; only
			// show fetches the user started.
			if (data.operation === "fetch" && !data.runId) return;
			const runId = data.runId ?? "";
			if (activeRunId.current !== null && activeRunId.current !== runId) {
				return;
			}
			activeRunId.current = runId;
			if (hideTimer.current) clearTimeout(hideTimer.current);
			setProgress({
				operation: data.operation,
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
	const isFetch = progress.operation === "fetch";
	const Icon = isFetch ? LuRefreshCw : LuArrowDown;
	const percent = Math.round((progress.done / progress.total) * 100);

	return (
		<div className="absolute inset-x-2 bottom-full z-10 mb-1 rounded-xl border border-border bg-popover px-3 py-2 shadow-md animate-in fade-in slide-in-from-bottom-2 duration-200">
			<div className="flex items-center gap-2 text-xs">
				<Icon
					className={cn("size-3.5 shrink-0", isDone ? "text-ok" : "text-warn")}
				/>
				<span className="min-w-0 flex-1 truncate">
					{isDone ? (
						isFetch ? (
							"Fetch complete"
						) : (
							"Pull complete"
						)
					) : progress.current ? (
						<>
							<span className="text-muted-foreground">
								{isFetch ? "Fetching " : "Pulling "}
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
						<>
							<span className="text-muted-foreground">
								{isFetch ? "Fetching repos" : "Pulling"}
							</span>
							{isFetch ? "…" : "..."}
						</>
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
