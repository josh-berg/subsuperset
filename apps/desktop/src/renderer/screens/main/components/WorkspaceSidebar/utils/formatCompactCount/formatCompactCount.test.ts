import { describe, expect, test } from "bun:test";
import { formatCompactCount } from "./formatCompactCount";

describe("formatCompactCount", () => {
	test("leaves counts under a thousand as they are", () => {
		expect(formatCompactCount(0)).toBe("0");
		expect(formatCompactCount(842)).toBe("842");
		expect(formatCompactCount(999)).toBe("999");
	});

	test("abbreviates thousands with one decimal", () => {
		expect(formatCompactCount(1200)).toBe("1.2k");
		expect(formatCompactCount(1000)).toBe("1k");
		expect(formatCompactCount(10000)).toBe("10k");
	});
});
