import { describe, expect, test } from "bun:test";
import {
	describePullSkips,
	MAX_LISTED_SKIPS,
	type PullSkip,
} from "./describePullSkips";

const skip = (overrides: Partial<PullSkip> = {}): PullSkip => ({
	repoName: "hudl-graphql",
	workspaceName: "YCHS-1",
	reason: "dirty",
	...overrides,
});

describe("describePullSkips", () => {
	test("names the workspace and the reason", () => {
		expect(describePullSkips([skip()])).toBe(
			"hudl-graphql / YCHS-1: uncommitted changes",
		);
	});

	test("lists one line per skip with its own reason", () => {
		expect(
			describePullSkips([
				skip({ reason: "conflict" }),
				skip({ workspaceName: "YCHS-2", reason: "no-upstream" }),
			]).split("\n"),
		).toEqual([
			"hudl-graphql / YCHS-1: rebase conflict, left unchanged",
			"hudl-graphql / YCHS-2: no upstream branch (remote may be deleted)",
		]);
	});

	test("collapses skips beyond the cap into a count", () => {
		const many = Array.from({ length: MAX_LISTED_SKIPS + 3 }, (_, i) =>
			skip({ workspaceName: `ws-${i}` }),
		);
		const lines = describePullSkips(many).split("\n");
		expect(lines).toHaveLength(MAX_LISTED_SKIPS + 1);
		expect(lines.at(-1)).toBe("+3 more");
	});
});
