import type { GitChangesStatus } from "shared/changes-types";
import { runGitTask } from "../workers/git-task-runner";
import {
	clearInFlightStatus,
	getCachedStatus,
	getInFlightStatus,
	makeStatusCacheKey,
	setCachedStatus,
	setInFlightStatus,
} from "./status-cache";

/**
 * Compute (or reuse) the git changes status for a worktree against a base
 * branch. Results are cached briefly and concurrent calls for the same
 * worktree and base branch are coalesced into one git run.
 *
 * Callers are responsible for validating that `worktreePath` is a registered
 * worktree. Errors from the git worker (for example `NotGitRepoError`) are
 * rethrown unchanged so each caller can map them to its own error type.
 */
export async function getChangesStatus({
	worktreePath,
	defaultBranch,
}: {
	worktreePath: string;
	defaultBranch: string;
}): Promise<GitChangesStatus> {
	const cacheKey = makeStatusCacheKey(worktreePath, defaultBranch);
	const cached = getCachedStatus(cacheKey);
	if (cached) {
		return cached;
	}

	const inFlight = getInFlightStatus(cacheKey);
	if (inFlight) {
		return inFlight;
	}

	let statusPromise!: Promise<GitChangesStatus>;
	statusPromise = (async (): Promise<GitChangesStatus> => {
		const result = await runGitTask(
			"getStatus",
			{ worktreePath, defaultBranch },
			{
				dedupeKey: cacheKey,
				strategy: "coalesce",
				timeoutMs: 45_000,
			},
		);

		// Guard against stale in-flight completion after explicit invalidation.
		if (getInFlightStatus(cacheKey) === statusPromise) {
			setCachedStatus(cacheKey, result);
		}
		return result;
	})();

	setInFlightStatus(cacheKey, statusPromise);
	try {
		return await statusPromise;
	} finally {
		if (getInFlightStatus(cacheKey) === statusPromise) {
			clearInFlightStatus(cacheKey);
		}
	}
}
