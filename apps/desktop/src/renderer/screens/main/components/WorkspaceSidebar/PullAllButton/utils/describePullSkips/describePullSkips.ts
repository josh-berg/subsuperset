export type PullSkipReason = "dirty" | "no-upstream" | "conflict" | "error";

export interface PullSkip {
	repoName: string;
	workspaceName: string;
	reason: PullSkipReason;
}

const REASON_TEXT: Record<PullSkipReason, string> = {
	dirty: "uncommitted changes",
	"no-upstream": "no upstream branch (remote may be deleted)",
	conflict: "rebase conflict, left unchanged",
	error: "pull failed (network or auth?)",
};

/** Skips listed individually before the rest collapse into "+N more". */
export const MAX_LISTED_SKIPS = 6;

/**
 * One line per skipped workspace ("repo / workspace: reason"), capped so a
 * large batch doesn't produce a wall of text.
 */
export function describePullSkips(skipped: readonly PullSkip[]): string {
	const lines = skipped
		.slice(0, MAX_LISTED_SKIPS)
		.map((s) => `${s.repoName} / ${s.workspaceName}: ${REASON_TEXT[s.reason]}`);
	const remaining = skipped.length - MAX_LISTED_SKIPS;
	if (remaining > 0) lines.push(`+${remaining} more`);
	return lines.join("\n");
}
