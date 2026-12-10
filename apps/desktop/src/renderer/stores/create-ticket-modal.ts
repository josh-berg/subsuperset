import { create } from "zustand";
import { devtools } from "zustand/middleware";

interface CreateTicketModalState {
	/** Workspaces the new ticket will group; null while the modal is closed. */
	workspaceIds: string[] | null;
	open: (workspaceIds: string[]) => void;
	close: () => void;
}

export const useCreateTicketModalStore = create<CreateTicketModalState>()(
	devtools(
		(set) => ({
			workspaceIds: null,
			// Deferred so the context menu that triggered this finishes closing first.
			open: (workspaceIds) => {
				setTimeout(() => set({ workspaceIds }), 0);
			},
			close: () => set({ workspaceIds: null }),
		}),
		{ name: "CreateTicketModalStore" },
	),
);
