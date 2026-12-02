import { useEffect } from "react";
import { acknowledgedStatus } from "shared/tabs-types";
import { useTabsStore } from "./store";
import { extractPaneIdsFromLayout } from "./utils";

/**
 * When the window regains focus, acknowledge `review`/`permission` panes in the
 * tab the user is already looking at. Navigation clears these on its own, but
 * coming back to an app already sitting on the finished tab triggers no
 * navigation, so the indicator and dock badge would linger.
 */
export function useAcknowledgeOnFocus() {
	useEffect(() => {
		const acknowledge = () => {
			if (!document.hasFocus()) return;
			const match = window.location.pathname.match(/\/workspace\/([^/]+)/);
			const workspaceId = match?.[1];
			if (!workspaceId) return;

			const state = useTabsStore.getState();
			const activeTabId = state.activeTabIds[workspaceId];
			const tab = state.tabs.find(
				(t) => t.id === activeTabId && t.workspaceId === workspaceId,
			);
			if (!tab) return;

			for (const paneId of extractPaneIdsFromLayout(tab.layout)) {
				const status = state.panes[paneId]?.status;
				const next = acknowledgedStatus(status);
				if (status && next !== status) state.setPaneStatus(paneId, next);
			}
		};

		window.addEventListener("focus", acknowledge);
		document.addEventListener("visibilitychange", acknowledge);
		return () => {
			window.removeEventListener("focus", acknowledge);
			document.removeEventListener("visibilitychange", acknowledge);
		};
	}, []);
}
