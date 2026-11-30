import { describe, expect, it } from "bun:test";
import { pickTicketColor, TICKET_COLORS } from "./ticket-colors";

describe("pickTicketColor", () => {
	it("starts with the first color", () => {
		expect(pickTicketColor([])).toBe(TICKET_COLORS[0]);
	});

	it("prefers the least used color", () => {
		expect(pickTicketColor([TICKET_COLORS[0], TICKET_COLORS[1]])).toBe(
			TICKET_COLORS[2],
		);
	});

	it("wraps once every color is used equally", () => {
		expect(pickTicketColor([...TICKET_COLORS])).toBe(TICKET_COLORS[0]);
	});
});
