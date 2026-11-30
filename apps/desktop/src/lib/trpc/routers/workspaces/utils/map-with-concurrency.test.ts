import { describe, expect, test } from "bun:test";
import { mapWithConcurrency } from "./map-with-concurrency";

function delay(ms: number): Promise<void> {
	return new Promise((resolve) => setTimeout(resolve, ms));
}

describe("mapWithConcurrency", () => {
	test("returns results in input order", async () => {
		const results = await mapWithConcurrency({
			items: [30, 5, 15, 1],
			limit: 2,
			fn: async (ms) => {
				await delay(ms);
				return ms * 2;
			},
		});
		expect(results).toEqual([60, 10, 30, 2]);
	});

	test("never exceeds the concurrency limit", async () => {
		let inFlight = 0;
		let peak = 0;
		await mapWithConcurrency({
			items: Array.from({ length: 12 }, (_, i) => i),
			limit: 4,
			fn: async () => {
				inFlight += 1;
				peak = Math.max(peak, inFlight);
				await delay(5);
				inFlight -= 1;
			},
		});
		expect(peak).toBeLessThanOrEqual(4);
		expect(peak).toBeGreaterThan(1);
	});

	test("handles an empty list", async () => {
		const results = await mapWithConcurrency({
			items: [],
			limit: 4,
			fn: async (x: number) => x,
		});
		expect(results).toEqual([]);
	});

	test("treats a limit below one as one", async () => {
		const results = await mapWithConcurrency({
			items: [1, 2, 3],
			limit: 0,
			fn: async (x) => x + 1,
		});
		expect(results).toEqual([2, 3, 4]);
	});
});
