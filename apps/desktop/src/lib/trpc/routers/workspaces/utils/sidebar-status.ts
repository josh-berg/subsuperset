import type { GitHubStatus } from "@subsuperset/local-db";
import type { ChangedFile, GitChangesStatus } from "shared/changes-types";

/**
 * Compact git summary shown on a sidebar row.
 *
 * - `behindBase`: commits on the base branch that this branch does not have
 *   (out of date). For a local (branch-type) workspace the base is its own
 *   remote branch, so this means "needs pull".
 * - `aheadUnpushed`: commits not yet pushed. Measured against the branch's
 *   upstream when it has one; otherwise against the base branch.
 * - `additions` / `deletions`: lines changed. Uses the whole branch diff
 *   against base when the branch has commits, else the uncommitted changes.
 */
export interface SidebarGitSummary {
	behindBase: number;
	aheadUnpushed: number;
	hasUpstream: boolean;
	additions: number;
	deletions: number;
}

export interface SidebarPullRequestSummary {
	state: "open" | "draft" | "merged" | "closed";
	number: number;
	url: string;
}

export interface SidebarStatusEntry extends SidebarGitSummary {
	pr: SidebarPullRequestSummary | null;
}

function sumLines(files: ChangedFile[]): {
	additions: number;
	deletions: number;
} {
	return files.reduce(
		(total, file) => ({
			additions: total.additions + (file.additions || 0),
			deletions: total.deletions + (file.deletions || 0),
		}),
		{ additions: 0, deletions: 0 },
	);
}

export function summarizeSidebarStatus(
	status: GitChangesStatus,
): SidebarGitSummary {
	const files =
		status.againstBase.length > 0
			? status.againstBase
			: [...status.staged, ...status.unstaged, ...status.untracked];

	return {
		behindBase: status.behind,
		aheadUnpushed: status.hasUpstream ? status.pushCount : status.ahead,
		hasUpstream: status.hasUpstream,
		...sumLines(files),
	};
}

/**
 * Picks the branch a workspace is compared against.
 *
 * Local (branch-type) workspaces compare against their own remote branch.
 * Worktrees use, in order: an explicit per-branch base configured in git, the
 * base recorded when the worktree was created, the project's default branch,
 * then "main".
 */
export function pickSidebarBaseBranch({
	isBranchWorkspace,
	workspaceBranch,
	configuredBase,
	persistedBase,
	projectDefaultBranch,
}: {
	isBranchWorkspace: boolean;
	workspaceBranch: string;
	configuredBase: string | null | undefined;
	persistedBase: string | null | undefined;
	projectDefaultBranch: string | null | undefined;
}): string {
	if (isBranchWorkspace) {
		return workspaceBranch;
	}
	return (
		configuredBase?.trim() ||
		persistedBase?.trim() ||
		projectDefaultBranch?.trim() ||
		"main"
	);
}

export function pickPullRequestSummary(
	githubStatus: GitHubStatus | null | undefined,
): SidebarPullRequestSummary | null {
	const pr = githubStatus?.pr;
	if (!pr) {
		return null;
	}
	return { state: pr.state, number: pr.number, url: pr.url };
}
