import { describe, expect, test } from "bun:test";
import { classifySync } from "./classifySync";

describe("classifySync", () => {
	test("is ok when not behind or only slightly behind", () => {
		expect(classifySync({ behind: 0 })).toBe("ok");
		expect(classifySync({ behind: 4 })).toBe("ok");
	});

	test("is stale from 5 commits behind", () => {
		expect(classifySync({ behind: 5 })).toBe("stale");
		expect(classifySync({ behind: 14 })).toBe("stale");
	});

	test("is very stale from 15 commits behind", () => {
		expect(classifySync({ behind: 15 })).toBe("veryStale");
		expect(classifySync({ behind: 120 })).toBe("veryStale");
	});
});
