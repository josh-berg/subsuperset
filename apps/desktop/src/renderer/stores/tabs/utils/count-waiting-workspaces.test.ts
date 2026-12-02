import { describe, expect, it } from "bun:test";
import { countWaitingWorkspaces } from "./count-waiting-workspaces";

const tab = (workspaceId: string, layout: string) => ({ workspaceId, layout });

describe("countWaitingWorkspaces", () => {
	it("counts a workspace once even with several waiting panes", () => {
		const state = {
			tabs: [tab("ws-1", "p1"), tab("ws-1", "p2")],
			panes: {
				p1: { status: "review" as const },
				p2: { status: "permission" as const },
			},
		};
		expect(countWaitingWorkspaces(state)).toBe(1);
	});

	it("ignores working and idle panes", () => {
		const state = {
			tabs: [tab("ws-1", "p1"), tab("ws-2", "p2")],
			panes: {
				p1: { status: "working" as const },
				p2: { status: "idle" as const },
			},
		};
		expect(countWaitingWorkspaces(state)).toBe(0);
	});

	it("ignores panes that are not in any tab layout", () => {
		const state = {
			tabs: [tab("ws-1", "p1")],
			panes: {
				p1: { status: "idle" as const },
				orphan: { status: "review" as const },
			},
		};
		expect(countWaitingWorkspaces(state)).toBe(0);
	});

	it("ignores workspaces that no longer exist", () => {
		const state = {
			tabs: [tab("ws-gone", "p1"), tab("ws-1", "p2")],
			panes: {
				p1: { status: "review" as const },
				p2: { status: "review" as const },
			},
		};
		expect(countWaitingWorkspaces(state, new Set(["ws-1"]))).toBe(1);
	});
});
