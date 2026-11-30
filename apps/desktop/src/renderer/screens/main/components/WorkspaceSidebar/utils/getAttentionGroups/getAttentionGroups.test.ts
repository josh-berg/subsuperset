import { describe, expect, it } from "bun:test";
import { getAttentionGroups } from "./getAttentionGroups";

const NOW = 100 * 60_000;
const minutesAgo = (m: number) => NOW - m * 60_000;

const workspaces = [
	{ id: "w1", name: "one", projectId: "p1", projectName: "api" },
	{ id: "w2", name: "two", projectId: "p2", projectName: "web" },
	{ id: "w3", name: "three", projectId: "p2", projectName: "web" },
	{ id: "w4", name: "four", projectId: "p1", projectName: "api" },
];
const tabs = [
	{ id: "t1", workspaceId: "w1" },
	{ id: "t2", workspaceId: "w2" },
	{ id: "t3", workspaceId: "w3" },
	{ id: "t4", workspaceId: "w4" },
];

describe("getAttentionGroups", () => {
	it("orders groups permission, review, working and excludes idle", () => {
		const result = getAttentionGroups({
			panes: {
				a: { tabId: "t1", status: "working", statusChangedAt: minutesAgo(1) },
				b: {
					tabId: "t2",
					status: "permission",
					statusChangedAt: minutesAgo(2),
				},
				c: { tabId: "t3", status: "review", statusChangedAt: minutesAgo(3) },
				d: { tabId: "t4", status: "idle" },
			},
			tabs,
			workspaces,
			now: NOW,
		});
		expect(result.groups.map((g) => g.status)).toEqual([
			"permission",
			"review",
			"working",
		]);
		expect(result.idleCount).toBe(1);
		expect(result.permissionCount).toBe(1);
		expect(result.reviewCount).toBe(1);
	});

	it("sorts longest wait first within a group, unknown last", () => {
		const result = getAttentionGroups({
			panes: {
				a: { tabId: "t1", status: "review", statusChangedAt: minutesAgo(5) },
				b: { tabId: "t2", status: "review", statusChangedAt: minutesAgo(30) },
				c: { tabId: "t3", status: "review" },
			},
			tabs,
			workspaces,
			now: NOW,
		});
		expect(result.groups[0]?.items.map((i) => i.id)).toEqual([
			"w2",
			"w1",
			"w3",
		]);
		expect(result.groups[0]?.items[0]?.minutesInState).toBe(30);
		expect(result.groups[0]?.items[2]?.minutesInState).toBeNull();
	});

	it("uses the most urgent pane status per workspace", () => {
		const result = getAttentionGroups({
			panes: {
				a: { tabId: "t1", status: "working", statusChangedAt: minutesAgo(9) },
				b: {
					tabId: "t1",
					status: "permission",
					statusChangedAt: minutesAgo(4),
				},
			},
			tabs,
			workspaces,
			now: NOW,
		});
		expect(result.groups).toHaveLength(1);
		expect(result.groups[0]?.status).toBe("permission");
		expect(result.groups[0]?.items[0]?.minutesInState).toBe(4);
	});

	it("counts running agent sessions with a minimum of one", () => {
		const result = getAttentionGroups({
			panes: {
				a: { tabId: "t1", status: "working", runningClaude: true },
				b: { tabId: "t1", status: "working", runningClaude: true },
				c: { tabId: "t2", status: "working" },
			},
			tabs,
			workspaces,
			now: NOW,
		});
		const items = result.groups[0]?.items ?? [];
		expect(items.find((i) => i.id === "w1")?.sessionCount).toBe(2);
		expect(items.find((i) => i.id === "w2")?.sessionCount).toBe(1);
	});

	it("takes the longest wait among panes sharing a status", () => {
		const result = getAttentionGroups({
			panes: {
				a: { tabId: "t1", status: "working", statusChangedAt: minutesAgo(2) },
				b: { tabId: "t1", status: "working", statusChangedAt: minutesAgo(12) },
			},
			tabs,
			workspaces,
			now: NOW,
		});
		expect(result.groups[0]?.items[0]?.minutesInState).toBe(12);
	});

	it("ignores panes whose tab is unknown and counts every workspace idle", () => {
		const result = getAttentionGroups({
			panes: { a: { tabId: "missing", status: "permission" } },
			tabs,
			workspaces,
			now: NOW,
		});
		expect(result.groups).toEqual([]);
		expect(result.idleCount).toBe(4);
	});
});
