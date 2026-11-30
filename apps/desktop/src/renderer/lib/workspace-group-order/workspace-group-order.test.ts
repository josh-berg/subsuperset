import { describe, expect, it } from "bun:test";
import { orderGroupsByCategory } from "./workspace-group-order";

const repo = (id: string) => ({ id, project: {} });
const folder = (id: string) => ({ id, project: { isGitless: true } });
const feature = (id: string) => ({ id, project: { isFeatureProject: true } });

describe("orderGroupsByCategory", () => {
	it("orders projects, repos, folders and keeps order within a category", () => {
		const ordered = orderGroupsByCategory([
			folder("f1"),
			repo("r1"),
			feature("p1"),
			repo("r2"),
		]);
		expect(ordered.map((g) => g.id)).toEqual(["p1", "r1", "r2", "f1"]);
	});
});
