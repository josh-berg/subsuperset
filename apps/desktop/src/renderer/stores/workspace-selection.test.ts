import { beforeEach, describe, expect, it } from "bun:test";
import { useWorkspaceSelectionStore } from "./workspace-selection";

const store = useWorkspaceSelectionStore;

describe("workspace selection", () => {
	beforeEach(() => store.getState().clearSelection());

	it("keeps selecting across repos with toggle", () => {
		store.getState().toggle("a", "p1");
		store.getState().toggle("b", "p2");
		expect([...store.getState().selectedIds]).toEqual(["a", "b"]);
		expect(store.getState().selectedProjectId).toBeNull();
	});

	it("reports the shared project while all selections are in one repo", () => {
		store.getState().toggle("a", "p1");
		store.getState().toggle("b", "p1");
		expect(store.getState().selectedProjectId).toBe("p1");
	});

	it("returns to a single project after deselecting the outlier", () => {
		store.getState().toggle("a", "p1");
		store.getState().toggle("b", "p2");
		store.getState().toggle("b", "p2");
		expect(store.getState().selectedProjectId).toBe("p1");
	});

	it("selectRange stays in one project", () => {
		store.getState().selectRange(["a", "b"], "p1");
		expect(store.getState().projectIdsById).toEqual({ a: "p1", b: "p1" });
	});

	it("clears everything", () => {
		store.getState().toggle("a", "p1");
		store.getState().clearSelection();
		expect(store.getState().selectedIds.size).toBe(0);
		expect(store.getState().projectIdsById).toEqual({});
	});

	it("counts the row you are on as the first selected row", () => {
		store.setState({ lastClickedId: "a", lastClickedProjectId: "p1" });
		store.getState().toggle("b", "p2");
		expect([...store.getState().selectedIds]).toEqual(["a", "b"]);
		expect(store.getState().projectIdsById).toEqual({ a: "p1", b: "p2" });
	});

	it("does not double count when toggling the row you are on", () => {
		store.setState({ lastClickedId: "a", lastClickedProjectId: "p1" });
		store.getState().toggle("a", "p1");
		expect([...store.getState().selectedIds]).toEqual(["a"]);
	});
});
