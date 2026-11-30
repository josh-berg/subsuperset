import type { inferRouterOutputs } from "@trpc/server";
import type { AppRouter } from "lib/trpc/routers";

export type SidebarStatusBatch =
	inferRouterOutputs<AppRouter>["workspaces"]["getSidebarStatusBatch"];

/** Everything a sidebar row needs: sync counts, diff size, cached PR summary. */
export type SidebarStatusEntry = NonNullable<SidebarStatusBatch[string]>;
