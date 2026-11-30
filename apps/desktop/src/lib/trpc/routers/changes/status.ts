import { TRPCError } from "@trpc/server";
import type { ChangedFile, GitChangesStatus } from "shared/changes-types";
import { z } from "zod";
import { publicProcedure, router } from "../..";
import { assertRegisteredWorktree } from "./security/path-validation";
import { getChangesStatus } from "./utils/get-changes-status";
import { runGitTask } from "./workers/git-task-runner";

export const createStatusRouter = () => {
	return router({
		getStatus: publicProcedure
			.input(
				z.object({
					worktreePath: z.string(),
					defaultBranch: z.string().optional(),
				}),
			)
			.query(async ({ input }): Promise<GitChangesStatus> => {
				assertRegisteredWorktree(input.worktreePath);

				try {
					return await getChangesStatus({
						worktreePath: input.worktreePath,
						defaultBranch: input.defaultBranch || "main",
					});
				} catch (error) {
					if (error instanceof Error && error.name === "NotGitRepoError") {
						throw new TRPCError({
							code: "BAD_REQUEST",
							message: error.message,
						});
					}
					throw error;
				}
			}),

		getCommitFiles: publicProcedure
			.input(
				z.object({
					worktreePath: z.string(),
					commitHash: z.string(),
				}),
			)
			.query(async ({ input }): Promise<ChangedFile[]> => {
				assertRegisteredWorktree(input.worktreePath);

				try {
					return await runGitTask(
						"getCommitFiles",
						{
							worktreePath: input.worktreePath,
							commitHash: input.commitHash,
						},
						{
							dedupeKey: `${input.worktreePath}:${input.commitHash}`,
							strategy: "coalesce",
							timeoutMs: 30_000,
						},
					);
				} catch (error) {
					if (error instanceof Error && error.name === "NotGitRepoError") {
						throw new TRPCError({
							code: "BAD_REQUEST",
							message: error.message,
						});
					}
					throw error;
				}
			}),
	});
};
