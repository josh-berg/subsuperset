import type { TerminalPreset } from "@subsuperset/local-db";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@subsuperset/ui/dropdown-menu";
import { useNavigate, useParams } from "@tanstack/react-router";
import { SquareTerminal } from "lucide-react";
import {
	useCallback,
	useEffect,
	useLayoutEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import { HiMiniCommandLine } from "react-icons/hi2";
import { LuChevronDown } from "react-icons/lu";
import {
	getPresetIcon,
	useIsDarkTheme,
} from "renderer/assets/app-icons/preset-icons";
import { electronTrpc } from "renderer/lib/electron-trpc";
import { usePresets } from "renderer/react-query/presets";
import { requestTabClose } from "renderer/stores/editor-state/editorCoordinator";
import { useTabsStore } from "renderer/stores/tabs/store";
import { useTabsWithPresets } from "renderer/stores/tabs/useTabsWithPresets";
import {
	extractPaneIdsFromLayout,
	isLastPaneInTab,
	resolveActiveTabIdForWorkspace,
} from "renderer/stores/tabs/utils";
import { type ActivePaneStatus, pickHigherStatus } from "shared/tabs-types";
import { GroupItem } from "./GroupItem";
import { NewTabDropZone } from "./NewTabDropZone";

const TAB_WIDTH = 164;
const GROUPED_PANE_WIDTH = 140;

function getTabWidth(paneCount: number): number {
	return paneCount > 1 ? paneCount * GROUPED_PANE_WIDTH : TAB_WIDTH;
}

function isPresetPinnedToBar(pinnedToBar: boolean | undefined): boolean {
	return pinnedToBar !== false;
}

function areStringArraysEqual(left: string[], right: string[]): boolean {
	if (left.length !== right.length) return false;
	return left.every((value, index) => value === right[index]);
}

function getPinnedPresetOrder(
	presets: Array<{ id: string; pinnedToBar?: boolean }>,
): string[] {
	return presets.flatMap((preset) =>
		isPresetPinnedToBar(preset.pinnedToBar) ? [preset.id] : [],
	);
}

function getTargetIndexForPinnedReorder({
	presets,
	pinnedPresetIds,
	presetId,
	targetPinnedIndex,
}: {
	presets: Array<{ id: string }>;
	pinnedPresetIds: string[];
	presetId: string;
	targetPinnedIndex: number;
}): number | null {
	const currentIndex = presets.findIndex((preset) => preset.id === presetId);
	if (currentIndex < 0) return null;

	const previousPinnedId =
		targetPinnedIndex > 0 ? pinnedPresetIds[targetPinnedIndex - 1] : undefined;
	const nextPinnedId =
		targetPinnedIndex < pinnedPresetIds.length - 1
			? pinnedPresetIds[targetPinnedIndex + 1]
			: undefined;

	if (nextPinnedId) {
		const nextIndex = presets.findIndex((preset) => preset.id === nextPinnedId);
		if (nextIndex < 0) return null;
		return currentIndex < nextIndex ? nextIndex - 1 : nextIndex;
	}

	if (previousPinnedId) {
		const previousIndex = presets.findIndex(
			(preset) => preset.id === previousPinnedId,
		);
		if (previousIndex < 0) return null;
		const adjustedPreviousIndex =
			currentIndex < previousIndex ? previousIndex - 1 : previousIndex;
		return adjustedPreviousIndex + 1;
	}

	return currentIndex;
}

const newTabButtonClass =
	"flex h-full items-center justify-center rounded-lg px-2 text-muted-foreground transition-colors hover:bg-accent/40 hover:text-foreground";

export function GroupStrip() {
	const { workspaceId: activeWorkspaceId } = useParams({ strict: false });

	const allTabs = useTabsStore((s) => s.tabs);
	const panes = useTabsStore((s) => s.panes);
	const activeTabIds = useTabsStore((s) => s.activeTabIds);
	const tabHistoryStacks = useTabsStore((s) => s.tabHistoryStacks);
	const renameTab = useTabsStore((s) => s.renameTab);
	const setActiveTab = useTabsStore((s) => s.setActiveTab);
	const movePaneToTab = useTabsStore((s) => s.movePaneToTab);
	const movePaneToNewTab = useTabsStore((s) => s.movePaneToNewTab);
	const reorderTabs = useTabsStore((s) => s.reorderTabs);
	const setPaneStatus = useTabsStore((s) => s.setPaneStatus);

	const navigate = useNavigate();
	const isDark = useIsDarkTheme();

	const { data: workspace } = electronTrpc.workspaces.get.useQuery(
		{ id: activeWorkspaceId ?? "" },
		{ enabled: !!activeWorkspaceId },
	);

	const { addTab, openPreset, openPresetInCurrentTerminal } =
		useTabsWithPresets(workspace?.projectId);
	const { presets, matchedPresets, reorderPresets } = usePresets(
		workspace?.projectId,
	);

	// Pinned preset ordering state
	const [localPinnedPresetIds, setLocalPinnedPresetIds] = useState<string[]>(
		() => getPinnedPresetOrder(matchedPresets),
	);

	const _pinnedPresets = useMemo(() => {
		const presetById = new Map(
			matchedPresets.map((preset, index) => [preset.id, { preset, index }]),
		);
		const orderedPinnedPresets: Array<{
			preset: (typeof matchedPresets)[number];
			index: number;
		}> = [];
		const seenIds = new Set<string>();

		for (const presetId of localPinnedPresetIds) {
			const item = presetById.get(presetId);
			if (!item) continue;
			if (!isPresetPinnedToBar(item.preset.pinnedToBar)) continue;
			orderedPinnedPresets.push(item);
			seenIds.add(presetId);
		}

		for (const [index, preset] of matchedPresets.entries()) {
			if (!isPresetPinnedToBar(preset.pinnedToBar)) continue;
			if (seenIds.has(preset.id)) continue;
			orderedPinnedPresets.push({ preset, index });
		}

		return orderedPinnedPresets;
	}, [matchedPresets, localPinnedPresetIds]);

	const _canOpenInCurrentTerminal = useTabsStore((state) => {
		if (!activeWorkspaceId) return false;
		const activeTabId = resolveActiveTabIdForWorkspace({
			workspaceId: activeWorkspaceId,
			tabs: state.tabs,
			activeTabIds: state.activeTabIds,
			tabHistoryStacks: state.tabHistoryStacks,
		});
		if (!activeTabId) return false;
		const paneId = state.focusedPaneIds[activeTabId];
		if (!paneId) return false;
		return state.panes[paneId]?.type === "terminal";
	});

	const tabs = useMemo(
		() =>
			activeWorkspaceId
				? allTabs.filter((tab) => tab.workspaceId === activeWorkspaceId)
				: [],
		[activeWorkspaceId, allTabs],
	);

	const activeTabId = useMemo(() => {
		if (!activeWorkspaceId) return null;
		return resolveActiveTabIdForWorkspace({
			workspaceId: activeWorkspaceId,
			tabs: allTabs,
			activeTabIds,
			tabHistoryStacks,
		});
	}, [activeWorkspaceId, activeTabIds, allTabs, tabHistoryStacks]);

	const tabStatusMap = useMemo(() => {
		const result = new Map<string, ActivePaneStatus>();
		for (const pane of Object.values(panes)) {
			if (!pane.status || pane.status === "idle") continue;
			const higher = pickHigherStatus(result.get(pane.tabId), pane.status);
			if (higher !== "idle") {
				result.set(pane.tabId, higher);
			}
		}
		return result;
	}, [panes]);

	// Sync pinned preset order from server
	useEffect(() => {
		const serverPinnedPresetIds = getPinnedPresetOrder(matchedPresets);
		setLocalPinnedPresetIds((current) =>
			areStringArraysEqual(current, serverPinnedPresetIds)
				? current
				: serverPinnedPresetIds,
		);
	}, [matchedPresets]);

	const handleAddGroup = () => {
		if (!activeWorkspaceId) return;
		addTab(activeWorkspaceId);
	};

	const handleOpenPreset = useCallback(
		(preset: TerminalPreset) => {
			if (!activeWorkspaceId) return;
			openPreset(activeWorkspaceId, preset, { target: "active-tab" });
		},
		[activeWorkspaceId, openPreset],
	);

	const _handleOpenPresetInCurrentTerminal = useCallback(
		(preset: TerminalPreset) => {
			if (!activeWorkspaceId) return;
			openPresetInCurrentTerminal(activeWorkspaceId, preset);
		},
		[activeWorkspaceId, openPresetInCurrentTerminal],
	);

	const _handleOpenPresetInNewTab = useCallback(
		(preset: TerminalPreset) => {
			if (!activeWorkspaceId) return;
			openPreset(activeWorkspaceId, preset, { target: "new-tab" });
		},
		[activeWorkspaceId, openPreset],
	);

	const _handleOpenPresetInPane = useCallback(
		(preset: TerminalPreset) => {
			if (!activeWorkspaceId) return;
			openPreset(activeWorkspaceId, preset, {
				target: "active-tab",
				modeOverride: "split-pane",
			});
		},
		[activeWorkspaceId, openPreset],
	);

	const _handleEditPreset = useCallback(
		(preset: TerminalPreset) => {
			navigate({
				to: "/settings/terminal",
				search: { editPresetId: preset.id },
			});
		},
		[navigate],
	);

	const _handleLocalPinnedReorder = useCallback(
		(fromIndex: number, toIndex: number) => {
			setLocalPinnedPresetIds((current) => {
				if (
					fromIndex < 0 ||
					fromIndex >= current.length ||
					toIndex < 0 ||
					toIndex >= current.length
				) {
					return current;
				}
				const next = [...current];
				const [moved] = next.splice(fromIndex, 1);
				next.splice(toIndex, 0, moved);
				return next;
			});
		},
		[],
	);

	const _handlePersistPinnedReorder = useCallback(
		(presetId: string, targetPinnedIndex: number) => {
			const reorderedPinnedPresetIds = [...localPinnedPresetIds];
			const currentPinnedIndex = reorderedPinnedPresetIds.indexOf(presetId);
			if (currentPinnedIndex === -1) return;
			const [moved] = reorderedPinnedPresetIds.splice(currentPinnedIndex, 1);
			reorderedPinnedPresetIds.splice(targetPinnedIndex, 0, moved);

			const targetIndex = getTargetIndexForPinnedReorder({
				presets,
				pinnedPresetIds: reorderedPinnedPresetIds,
				presetId,
				targetPinnedIndex,
			});
			if (targetIndex === null) return;
			reorderPresets.mutate({ presetId, targetIndex });
		},
		[presets, localPinnedPresetIds, reorderPresets],
	);

	const firstPreset = matchedPresets[0];
	const firstPresetLabel = firstPreset
		? firstPreset.name || firstPreset.description || "preset"
		: "";
	const firstPresetIcon = firstPreset
		? getPresetIcon(firstPreset.name, isDark)
		: null;

	const handleSelectGroup = (tabId: string) => {
		if (activeWorkspaceId) setActiveTab(activeWorkspaceId, tabId);
	};

	const handleCloseGroup = (tabId: string) => {
		requestTabClose(tabId);
	};

	const handleRenameGroup = (tabId: string, newName: string) => {
		renameTab(tabId, newName);
	};

	const handleMarkTabAsUnread = (tabId: string) => {
		for (const pane of Object.values(panes)) {
			if (pane.tabId === tabId) {
				setPaneStatus(pane.id, "review");
			}
		}
	};

	const handleReorderTabs = useCallback(
		(fromIndex: number, toIndex: number) => {
			if (activeWorkspaceId) {
				reorderTabs(activeWorkspaceId, fromIndex, toIndex);
			}
		},
		[activeWorkspaceId, reorderTabs],
	);

	const checkIsLastPaneInTab = useCallback((paneId: string) => {
		const freshPanes = useTabsStore.getState().panes;
		const pane = freshPanes[paneId];
		if (!pane) return true;
		return isLastPaneInTab(freshPanes, pane.tabId);
	}, []);

	// Overflow detection for tabs bar
	const scrollContainerRef = useRef<HTMLDivElement>(null);
	const tabsTrackRef = useRef<HTMLDivElement>(null);
	const [_hasTabOverflow, setHasTabOverflow] = useState(false);

	const updateOverflow = useCallback(() => {
		const container = scrollContainerRef.current;
		const track = tabsTrackRef.current;
		if (!container || !track) return;
		setHasTabOverflow(track.scrollWidth > container.clientWidth + 1);
	}, []);

	useLayoutEffect(() => {
		const container = scrollContainerRef.current;
		const track = tabsTrackRef.current;
		if (!container || !track) return;

		updateOverflow();
		const resizeObserver = new ResizeObserver(updateOverflow);
		resizeObserver.observe(container);
		resizeObserver.observe(track);
		window.addEventListener("resize", updateOverflow);

		return () => {
			resizeObserver.disconnect();
			window.removeEventListener("resize", updateOverflow);
		};
	}, [updateOverflow]);

	useEffect(() => {
		requestAnimationFrame(updateOverflow);
	}, [updateOverflow]);

	return (
		<div className="flex flex-col shrink-0 bg-background">
			{/* Tabs bar */}
			<NewTabDropZone
				onDrop={movePaneToNewTab}
				isLastPaneInTab={checkIsLastPaneInTab}
				className="relative flex h-10 min-w-0 items-stretch shrink-0"
			>
				<div
					ref={scrollContainerRef}
					className="flex min-w-0 flex-1 items-stretch overflow-x-auto overflow-y-hidden"
					style={{ scrollbarWidth: "none" }}
				>
					<div ref={tabsTrackRef} className="flex items-stretch">
						{tabs.map((tab, index) => (
							<div
								key={tab.id}
								className="h-full shrink-0 p-1"
								style={{
									width: `${getTabWidth(extractPaneIdsFromLayout(tab.layout).length)}px`,
								}}
							>
								<GroupItem
									tab={tab}
									index={index}
									isActive={tab.id === activeTabId}
									status={tabStatusMap.get(tab.id) ?? null}
									onSelect={() => handleSelectGroup(tab.id)}
									onClose={() => handleCloseGroup(tab.id)}
									onRename={(newName) => handleRenameGroup(tab.id, newName)}
									onMarkAsUnread={() => handleMarkTabAsUnread(tab.id)}
									onPaneDrop={(paneId) => movePaneToTab(paneId, tab.id)}
									onReorder={handleReorderTabs}
								/>
							</div>
						))}
						<div className="my-1 ml-1 flex shrink-0 items-center gap-0.5">
							<button
								type="button"
								onClick={handleAddGroup}
								className={newTabButtonClass}
								aria-label="New terminal"
								title="New terminal"
							>
								<SquareTerminal className="size-3.5" />
							</button>
							{firstPreset && (
								<button
									type="button"
									onClick={() => handleOpenPreset(firstPreset)}
									className={newTabButtonClass}
									aria-label={`New ${firstPresetLabel}`}
									title={`New ${firstPresetLabel}`}
								>
									{firstPresetIcon ? (
										<img
											src={firstPresetIcon}
											alt=""
											className="size-3.5 object-contain"
										/>
									) : (
										<HiMiniCommandLine className="size-3.5" />
									)}
								</button>
							)}
							<DropdownMenu>
								<DropdownMenuTrigger asChild>
									<button
										type="button"
										className="flex h-full items-center justify-center rounded-lg px-1 text-muted-foreground transition-colors hover:bg-accent/40 hover:text-foreground"
										aria-label="More terminals and shortcuts"
									>
										<LuChevronDown className="size-3" />
									</button>
								</DropdownMenuTrigger>
								<DropdownMenuContent
									align="start"
									onCloseAutoFocus={(event) => {
										// The menu's focus trap reclaims focus from a terminal that
										// mounts while it is open, so focus it once the menu is gone.
										event.preventDefault();
										requestAnimationFrame(() => {
											document
												.querySelector<HTMLTextAreaElement>(
													".mosaic-window-focused .xterm-helper-textarea",
												)
												?.focus();
										});
									}}
								>
									{matchedPresets.map((preset) => (
										<DropdownMenuItem
											key={preset.id}
											onSelect={() => handleOpenPreset(preset)}
										>
											{(() => {
												const icon = getPresetIcon(preset.name, isDark);
												return icon ? (
													<img
														src={icon}
														alt=""
														className="size-4 mr-2 object-contain"
													/>
												) : (
													<HiMiniCommandLine className="size-4 mr-2" />
												);
											})()}
											{preset.name || preset.description || "default"}
										</DropdownMenuItem>
									))}
									{matchedPresets.length > 0 && <DropdownMenuSeparator />}
									<DropdownMenuItem onSelect={handleAddGroup}>
										<SquareTerminal className="size-4 mr-2" />
										New terminal
									</DropdownMenuItem>
								</DropdownMenuContent>
							</DropdownMenu>
						</div>
					</div>
				</div>
			</NewTabDropZone>
		</div>
	);
}
