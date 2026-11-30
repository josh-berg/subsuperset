import {
	STALE_BEHIND_THRESHOLD,
	VERY_STALE_BEHIND_THRESHOLD,
} from "./constants";

export type SyncSeverity = "ok" | "stale" | "veryStale";

/** Severity of being behind the base branch: ok below 5, stale from 5, very stale from 15. */
export function classifySync({ behind }: { behind: number }): SyncSeverity {
	if (behind >= VERY_STALE_BEHIND_THRESHOLD) return "veryStale";
	if (behind >= STALE_BEHIND_THRESHOLD) return "stale";
	return "ok";
}
