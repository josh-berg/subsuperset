import { describe, expect, it } from "bun:test";
import { summarizeTicketProgress } from "./summarizeTicketProgress";

describe("summarizeTicketProgress", () => {
	it("summarizes merged and open pull requests", () => {
		const result = summarizeTicketProgress(["merged", "merged", "open"]);
		expect(result.summary).toBe("2 of 3 merged, 1 open");
		expect(result.none).toBe(0);
	});

	it("mentions drafts and members without a pull request", () => {
		const result = summarizeTicketProgress(["draft", "none", "closed"]);
		expect(result.summary).toBe("0 of 3 merged, 1 draft, 2 no PR");
		expect(result.none).toBe(2);
	});

	it("handles an empty ticket", () => {
		expect(summarizeTicketProgress([]).summary).toBe("0 of 0 merged");
	});
});
