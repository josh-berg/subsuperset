import { describe, expect, test } from "bun:test";
import { PROJECT_COLOR_DEFAULT } from "shared/constants/project-colors";
import { getRepoRailColor, hexToRgba, isCustomColor } from "./projectColor";

describe("hexToRgba", () => {
	test("converts a hex color with the given alpha", () => {
		expect(hexToRgba("#6366f1", 0.5)).toBe("rgba(99, 102, 241, 0.5)");
	});
});

describe("isCustomColor", () => {
	test("is false for the default color value", () => {
		expect(isCustomColor(PROJECT_COLOR_DEFAULT)).toBe(false);
	});

	test("is true for a hex color", () => {
		expect(isCustomColor("#14b8a6")).toBe(true);
	});

	test("is false for a non-hex string", () => {
		expect(isCustomColor("teal")).toBe(false);
	});
});

describe("getRepoRailColor", () => {
	test("mixes the project color into the canvas when custom", () => {
		expect(getRepoRailColor("#f97316")).toBe(
			"color-mix(in srgb, #f97316 55%, var(--canvas))",
		);
	});

	test("falls back to the border token for the default color", () => {
		expect(getRepoRailColor(PROJECT_COLOR_DEFAULT)).toBe("var(--border)");
	});
});
