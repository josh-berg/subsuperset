import { isAnyRunning } from "renderer/lib/terminal/confirm-close-terminals";
import { create } from "zustand";

interface InlineCloseConfirmState {
	pendingTabId: string | null;
	settle: (ok: boolean) => void;
}

export const useInlineCloseConfirmStore = create<InlineCloseConfirmState>()(
	() => ({ pendingTabId: null, settle: () => {} }),
);

/**
 * Resolves true when the tab may close. If a process is running, the tab shows
 * an inline confirmation; requesting the same tab again confirms it.
 */
export async function confirmTabCloseInline(
	tabId: string,
	paneIds: string[],
): Promise<boolean> {
	const current = useInlineCloseConfirmStore.getState();
	if (current.pendingTabId === tabId) {
		current.settle(true);
		return false;
	}

	if (!(await isAnyRunning(paneIds))) return true;

	// A different tab was awaiting confirmation: treat that as cancelled.
	useInlineCloseConfirmStore.getState().settle(false);

	return new Promise<boolean>((resolve) => {
		useInlineCloseConfirmStore.setState({
			pendingTabId: tabId,
			settle: (ok) => {
				useInlineCloseConfirmStore.setState({
					pendingTabId: null,
					settle: () => {},
				});
				resolve(ok);
			},
		});
	});
}
