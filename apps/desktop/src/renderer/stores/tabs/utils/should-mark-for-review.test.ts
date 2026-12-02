import { describe, expect, it } from "bun:test";
import { shouldMarkForReview } from "./should-mark-for-review";

const base = {
	viewingWorkspaceId: "ws-1",
	paneWorkspaceId: "ws-1",
	paneTabId: "tab-1",
	activeTabId: "tab-1",
	windowFocused: true,
};

describe("shouldMarkForReview", () => {
	it("is false when the user is looking at the pane", () => {
		expect(shouldMarkForReview(base)).toBe(false);
	});

	it("is true when the window is not focused", () => {
		expect(shouldMarkForReview({ ...base, windowFocused: false })).toBe(true);
	});

	it("is true when viewing a different workspace", () => {
		expect(shouldMarkForReview({ ...base, viewingWorkspaceId: "ws-2" })).toBe(
			true,
		);
	});

	it("is true when the pane is in a background tab", () => {
		expect(shouldMarkForReview({ ...base, activeTabId: "tab-2" })).toBe(true);
	});
});
