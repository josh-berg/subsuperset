import { describe, expect, test } from "bun:test";
import { computeDiffBlocks } from "./computeDiffBlocks";

describe("computeDiffBlocks", () => {
	test("draws nothing when there are no changes", () => {
		expect(computeDiffBlocks({ additions: 0, deletions: 0 })).toEqual({
			green: 0,
			red: 0,
		});
	});

	test("is all green only when there are no deletions", () => {
		expect(computeDiffBlocks({ additions: 40, deletions: 0 })).toEqual({
			green: 5,
			red: 0,
		});
	});

	test("is all red when there are no additions", () => {
		expect(computeDiffBlocks({ additions: 0, deletions: 40 })).toEqual({
			green: 0,
			red: 5,
		});
	});

	test("splits proportionally", () => {
		expect(computeDiffBlocks({ additions: 204, deletions: 188 })).toEqual({
			green: 3,
			red: 2,
		});
	});

	test("keeps at least one green block for a few additions among many deletions", () => {
		expect(computeDiffBlocks({ additions: 4, deletions: 142 })).toEqual({
			green: 1,
			red: 4,
		});
	});

	test("keeps at least one red block for a few deletions among many additions", () => {
		expect(computeDiffBlocks({ additions: 500, deletions: 2 })).toEqual({
			green: 4,
			red: 1,
		});
	});
});
