import { describe, expect, it } from "bun:test";
import { orderTicketMembers, parseMemberOrder } from "./orderTicketMembers";

const m = (workspaceId: string) => ({ workspaceId });

describe("parseMemberOrder", () => {
	it("parses a JSON string array", () => {
		expect(parseMemberOrder('["a","b"]')).toEqual(["a", "b"]);
	});
	it("returns [] for null, garbage and non-arrays", () => {
		expect(parseMemberOrder(null)).toEqual([]);
		expect(parseMemberOrder("nope")).toEqual([]);
		expect(parseMemberOrder('{"a":1}')).toEqual([]);
	});
	it("drops non-string entries", () => {
		expect(parseMemberOrder('["a",1,null]')).toEqual(["a"]);
	});
});

describe("orderTicketMembers", () => {
	it("returns members unchanged without an order", () => {
		const members = [m("a"), m("b")];
		expect(orderTicketMembers(members, [])).toBe(members);
	});
	it("sorts by the stored order", () => {
		expect(
			orderTicketMembers([m("a"), m("b"), m("c")], ["c", "a", "b"]).map(
				(x) => x.workspaceId,
			),
		).toEqual(["c", "a", "b"]);
	});
	it("puts unlisted members last in their original order", () => {
		expect(
			orderTicketMembers([m("x"), m("a"), m("y"), m("b")], ["b", "a"]).map(
				(x) => x.workspaceId,
			),
		).toEqual(["b", "a", "x", "y"]);
	});
	it("ignores stale ids", () => {
		expect(
			orderTicketMembers([m("a"), m("b")], ["gone", "b", "a"]).map(
				(x) => x.workspaceId,
			),
		).toEqual(["b", "a"]);
	});
});
