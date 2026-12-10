import { describe, expect, it } from "bun:test";
import { buildJiraUrl } from "./buildJiraUrl";

describe("buildJiraUrl", () => {
	const template = "https://acme.atlassian.net/browse/{key}";

	it("substitutes the key", () => {
		expect(buildJiraUrl(template, "ABC-123")).toBe(
			"https://acme.atlassian.net/browse/ABC-123",
		);
	});

	it("substitutes every occurrence and encodes the key", () => {
		expect(buildJiraUrl("https://x.test/{key}?q={key}", "A B")).toBe(
			"https://x.test/A%20B?q=A%20B",
		);
	});

	it("returns null without a template or key", () => {
		expect(buildJiraUrl(null, "ABC-1")).toBeNull();
		expect(buildJiraUrl("  ", "ABC-1")).toBeNull();
		expect(buildJiraUrl(template, null)).toBeNull();
		expect(buildJiraUrl(template, " ")).toBeNull();
	});

	it("rejects non-http(s) results", () => {
		expect(buildJiraUrl("javascript:alert('{key}')", "ABC-1")).toBeNull();
		expect(buildJiraUrl("{key}", "https://evil.test")).toBeNull();
	});
});
