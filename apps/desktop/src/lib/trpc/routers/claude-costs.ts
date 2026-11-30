import { collectClaudeUsage } from "main/lib/claude-costs";
import { z } from "zod";
import { publicProcedure, router } from "..";

export const claudeUsageSnapshotSchema = z.object({
	spend: z
		.object({
			enabled: z.boolean(),
			usedMinor: z.number(),
			limitMinor: z.number(),
			currency: z.string(),
			exponent: z.number().int().min(0),
		})
		.nullable(),
	fetchedAt: z.number().int().min(0),
	stale: z.boolean(),
	error: z
		.enum(["no_credentials", "unauthorized", "rate_limited", "network"])
		.nullable(),
});

export type ClaudeUsageSnapshot = z.infer<typeof claudeUsageSnapshotSchema>;

export const createClaudeCostsRouter = () => {
	return router({
		getSnapshot: publicProcedure
			.input(z.object({ force: z.boolean().optional() }).optional())
			.output(claudeUsageSnapshotSchema)
			.query(async ({ input }) => {
				return collectClaudeUsage(input?.force);
			}),
	});
};
