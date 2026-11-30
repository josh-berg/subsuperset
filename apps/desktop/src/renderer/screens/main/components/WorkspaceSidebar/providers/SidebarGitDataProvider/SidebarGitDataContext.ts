import { createContext } from "react";
import type { SidebarStatusBatch } from "./types";

export const SidebarGitDataContext = createContext<SidebarStatusBatch | null>(
	null,
);
