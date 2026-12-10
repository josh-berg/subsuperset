import { describe, expect, it } from "bun:test";
import { moveTicketMember } from "./moveTicketMember";

describe("moveTicketMember", () => {
	it("moves down onto the target slot", () => {
		expect(moveTicketMember(["a", "b", "c"], "a", "c")).toEqual([
			"b",
			"c",
			"a",
		]);
	});
	it("moves up onto the target slot", () => {
		expect(moveTicketMember(["a", "b", "c"], "c", "a")).toEqual([
			"c",
			"a",
			"b",
		]);
	});
	it("returns the same array for no-ops and unknown ids", () => {
		const ids = ["a", "b"];
		expect(moveTicketMember(ids, "a", "a")).toBe(ids);
		expect(moveTicketMember(ids, "x", "a")).toBe(ids);
	});
});
