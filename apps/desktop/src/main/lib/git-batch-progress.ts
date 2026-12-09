import { EventEmitter } from "node:events";

export interface GitBatchProgress {
	operation: "pull" | "fetch" | "prs";
	/** Identifies one run so overlapping batches don't mix their counters. */
	runId?: string;
	done: number;
	total: number;
	/** What is being worked on right now (workspaceName is pull and prs only). */
	current?: { repoName: string; workspaceName?: string };
}

/**
 * Broadcasts progress for the sidebar's "Pull All" / "Fetch All" batch
 * operations so the renderer can show a live x/y counter while they run.
 */
export const gitBatchProgressEmitter = new EventEmitter();
