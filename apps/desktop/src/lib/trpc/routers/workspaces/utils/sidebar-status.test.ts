import { describe, expect, test } from "bun:test";
import type { GitHubStatus } from "@subsuperset/local-db";
import type { ChangedFile, GitChangesStatus } from "shared/changes-types";
import {
	pickPullRequestSummary,
	pickSidebarBaseBranch,
	summarizeSidebarStatus,
} from "./sidebar-status";

function file(additions: number, deletions: number): ChangedFile {
	return { path: "a.ts", status: "modified", additions, deletions };
}

function makeStatus(overrides: Partial<GitChangesStatus>): GitChangesStatus {
	return {
		branch: "feature",
		defaultBranch: "main",
		againstBase: [],
		commits: [],
		staged: [],
		unstaged: [],
		untracked: [],
		ahead: 0,
		behind: 0,
		pushCount: 0,
		pullCount: 0,
		hasUpstream: false,
		...overrides,
	};
}

describe("summarizeSidebarStatus", () => {
	test("reports commits behind the base branch", () => {
		expect(summarizeSidebarStatus(makeStatus({ behind: 6 })).behindBase).toBe(
			6,
		);
	});

	test("counts unpushed commits against the upstream when there is one", () => {
		const summary = summarizeSidebarStatus(
			makeStatus({ hasUpstream: true, pushCount: 2, ahead: 9 }),
		);
		expect(summary.aheadUnpushed).toBe(2);
		expect(summary.hasUpstream).toBe(true);
	});

	test("falls back to commits ahead of base when there is no upstream", () => {
		const summary = summarizeSidebarStatus(
			makeStatus({ hasUpstream: false, pushCount: 0, ahead: 3 }),
		);
		expect(summary.aheadUnpushed).toBe(3);
	});

	test("uses the whole branch diff against base when the branch has commits", () => {
		const summary = summarizeSidebarStatus(
			makeStatus({
				againstBase: [file(10, 2), file(5, 1)],
				unstaged: [file(100, 100)],
			}),
		);
		expect(summary.additions).toBe(15);
		expect(summary.deletions).toBe(3);
	});

	test("uses uncommitted changes when there are no commits against base", () => {
		const summary = summarizeSidebarStatus(
			makeStatus({
				staged: [file(1, 0)],
				unstaged: [file(2, 3)],
				untracked: [file(4, 0)],
			}),
		);
		expect(summary.additions).toBe(7);
		expect(summary.deletions).toBe(3);
	});

	test("reports zeros for a clean branch", () => {
		const summary = summarizeSidebarStatus(makeStatus({}));
		expect(summary).toEqual({
			behindBase: 0,
			aheadUnpushed: 0,
			hasUpstream: false,
			additions: 0,
			deletions: 0,
		});
	});
});

describe("pickSidebarBaseBranch", () => {
	const base = {
		isBranchWorkspace: false,
		workspaceBranch: "feature",
		configuredBase: null,
		persistedBase: null,
		projectDefaultBranch: null,
	};

	test("local workspaces compare against their own branch", () => {
		expect(
			pickSidebarBaseBranch({
				...base,
				isBranchWorkspace: true,
				workspaceBranch: "main",
				configuredBase: "develop",
			}),
		).toBe("main");
	});

	test("prefers the configured base, then the persisted base, then the project default", () => {
		expect(
			pickSidebarBaseBranch({
				...base,
				configuredBase: "release",
				persistedBase: "develop",
				projectDefaultBranch: "main",
			}),
		).toBe("release");
		expect(
			pickSidebarBaseBranch({
				...base,
				persistedBase: " develop ",
				projectDefaultBranch: "main",
			}),
		).toBe("develop");
		expect(
			pickSidebarBaseBranch({ ...base, projectDefaultBranch: "master" }),
		).toBe("master");
	});

	test("falls back to main", () => {
		expect(pickSidebarBaseBranch(base)).toBe("main");
		expect(pickSidebarBaseBranch({ ...base, configuredBase: "  " })).toBe(
			"main",
		);
	});
});

describe("pickPullRequestSummary", () => {
	test("returns null without a pull request", () => {
		expect(pickPullRequestSummary(null)).toBeNull();
		expect(pickPullRequestSummary(undefined)).toBeNull();
		expect(
			pickPullRequestSummary({ pr: null } as unknown as GitHubStatus),
		).toBeNull();
	});

	test("returns only state, number and url", () => {
		const status = {
			pr: {
				number: 412,
				title: "Remove nav",
				url: "https://example.com/pr/412",
				state: "open",
				additions: 4,
				deletions: 142,
			},
		} as unknown as GitHubStatus;
		expect(pickPullRequestSummary(status)).toEqual({
			state: "open",
			number: 412,
			url: "https://example.com/pr/412",
		});
	});
});
