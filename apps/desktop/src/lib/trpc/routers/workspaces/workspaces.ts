import { mergeRouters } from "../..";
import { createCreateProcedures } from "./procedures/create";
import { createDeleteProcedures } from "./procedures/delete";
import { createGitStatusProcedures } from "./procedures/git-status";
import { createInitProcedures } from "./procedures/init";
import { createQueryProcedures } from "./procedures/query";
import { createSectionsProcedures } from "./procedures/sections";
import { createStatusProcedures } from "./procedures/status";
import { createTicketsProcedures } from "./procedures/tickets";

export const createWorkspacesRouter = () => {
	return mergeRouters(
		createCreateProcedures(),
		createDeleteProcedures(),
		createQueryProcedures(),
		createGitStatusProcedures(),
		createStatusProcedures(),
		createInitProcedures(),
		createSectionsProcedures(),
		createTicketsProcedures(),
	);
};

export type WorkspacesRouter = ReturnType<typeof createWorkspacesRouter>;
