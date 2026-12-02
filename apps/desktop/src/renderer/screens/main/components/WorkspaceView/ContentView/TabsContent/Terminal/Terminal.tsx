import type { FitAddon } from "@xterm/addon-fit";
import type { SearchAddon } from "@xterm/addon-search";
import type { Terminal as XTerm } from "@xterm/xterm";
import "@xterm/xterm/css/xterm.css";
import { toast } from "@subsuperset/ui/sonner";
import { useEffect, useRef, useState } from "react";
import { electronTrpc } from "renderer/lib/electron-trpc";
import { buildTerminalCommand } from "renderer/lib/terminal/launch-command";
import { useTabsStore } from "renderer/stores/tabs/store";
import { useTerminalTheme } from "renderer/stores/theme";
import { SessionKilledOverlay } from "./components";
import {
	DEFAULT_TERMINAL_FONT_FAMILY,
	DEFAULT_TERMINAL_FONT_SIZE,
} from "./config";
import { getDefaultTerminalBg, type TerminalRendererRef } from "./helpers";
import {
	useFileLinkClick,
	useTerminalColdRestore,
	useTerminalConnection,
	useTerminalCwd,
	useTerminalHotkeys,
	useTerminalLifecycle,
	useTerminalModes,
	useTerminalRefs,
	useTerminalRestore,
	useTerminalStream,
} from "./hooks";
import { ScrollToBottomButton } from "./ScrollToBottomButton";
import { TerminalSearch } from "./TerminalSearch";
import type {
	TerminalExitReason,
	TerminalProps,
	TerminalStreamEvent,
} from "./types";
import { arrayBufferToBase64, shellEscapePaths } from "./utils";
import * as v1TerminalCache from "./v1-terminal-cache";

const stripLeadingEmoji = (text: string) =>
	text.trim().replace(/^[\p{Emoji}\p{Symbol}]\s*/u, "");

export const Terminal = ({ paneId, tabId, workspaceId }: TerminalProps) => {
	const pane = useTabsStore((s) => s.panes[paneId]);
	const isWorkspaceRunPane = Boolean(pane?.workspaceRun?.workspaceId);
	const paneInitialCwd = pane?.initialCwd;
	const clearPaneInitialData = useTabsStore((s) => s.clearPaneInitialData);

	const { data: workspaceData } = electronTrpc.workspaces.get.useQuery(
		{ id: workspaceId },
		{ staleTime: 30_000 },
	);
	const isUnnamedRef = useRef(false);
	isUnnamedRef.current = workspaceData?.isUnnamed ?? false;

	const { data: workspaceRunConfig } =
		electronTrpc.workspaces.getResolvedRunCommands.useQuery(
			{ workspaceId },
			{ enabled: isWorkspaceRunPane },
		);

	const workspaceRunRestartCommand = isWorkspaceRunPane
		? buildTerminalCommand(workspaceRunConfig?.commands)
		: null;
	const defaultRestartCommandRef = useRef<string | undefined>(undefined);
	defaultRestartCommandRef.current =
		workspaceRunRestartCommand ?? pane?.workspaceRun?.command;

	const utils = electronTrpc.useUtils();
	const saveDroppedFile = electronTrpc.terminal.saveDroppedFile.useMutation();
	const filterExistingFiles =
		electronTrpc.terminal.filterExistingFiles.useMutation();
	const updateWorkspace = electronTrpc.workspaces.update.useMutation({
		onSuccess: () => {
			utils.workspaces.getAllGrouped.invalidate();
			utils.workspaces.get.invalidate({ id: workspaceId });
		},
	});

	const renameUnnamedWorkspaceRef = useRef<(title: string) => void>(() => {});
	renameUnnamedWorkspaceRef.current = (title: string) => {
		const cleanedTitle = stripLeadingEmoji(title);
		if (isUnnamedRef.current && cleanedTitle) {
			updateWorkspace.mutate({
				id: workspaceId,
				patch: { name: cleanedTitle, preserveUnnamedStatus: true },
			});
		}
	};
	const terminalRef = useRef<HTMLDivElement>(null);
	const xtermRef = useRef<XTerm | null>(null);
	const fitAddonRef = useRef<FitAddon | null>(null);
	const searchAddonRef = useRef<SearchAddon | null>(null);
	const rendererRef = useRef<TerminalRendererRef | null>(null);
	const isExitedRef = useRef(false);
	const [exitStatus, setExitStatus] = useState<"killed" | "exited" | null>(
		null,
	);
	const wasKilledByUserRef = useRef(false);
	const pendingEventsRef = useRef<TerminalStreamEvent[]>([]);
	const commandBufferRef = useRef("");
	const tabIdRef = useRef(tabId);
	tabIdRef.current = tabId;
	const setFocusedPane = useTabsStore((s) => s.setFocusedPane);
	const setPaneName = useTabsStore((s) => s.setPaneName);
	const focusedPaneId = useTabsStore((s) => s.focusedPaneIds[tabId]);
	const terminalTheme = useTerminalTheme();

	// Terminal connection state and mutations
	const {
		connectionError,
		setConnectionError,
		workspaceCwd,
		refs: {
			createOrAttach: createOrAttachRef,
			write: writeRef,
			resize: resizeRef,
			cancelCreateOrAttach: cancelCreateOrAttachRef,
			clearScrollback: clearScrollbackRef,
		},
	} = useTerminalConnection({ workspaceId });

	// Terminal CWD management
	const { updateCwdFromData } = useTerminalCwd({
		paneId,
		initialCwd: paneInitialCwd,
		workspaceCwd,
	});

	// Terminal modes tracking
	const {
		isAlternateScreenRef,
		isBracketedPasteRef,
		modeScanBufferRef,
		updateModesFromData,
		resetModes,
	} = useTerminalModes();

	// File link click handler
	const { handleFileLinkClick } = useFileLinkClick({
		workspaceId,
		workspaceCwd,
	});

	// URL click handler - opens in app browser or system browser based on setting
	const { data: openLinksInApp } =
		electronTrpc.settings.getOpenLinksInApp.useQuery();
	const openInBrowserPane = useTabsStore((s) => s.openInBrowserPane);
	const handleUrlClickRef = useRef<((url: string) => void) | undefined>(
		undefined,
	);
	handleUrlClickRef.current = openLinksInApp
		? (url: string) => openInBrowserPane(workspaceId, url)
		: undefined;

	// Refs for stream event handlers (populated after useTerminalStream)
	// These allow flushPendingEvents to call the handlers via refs
	const handleTerminalExitRef = useRef<
		(exitCode: number, xterm: XTerm, reason?: TerminalExitReason) => void
	>(() => {});
	const handleStreamErrorRef = useRef<
		(
			event: Extract<TerminalStreamEvent, { type: "error" }>,
			xterm: XTerm,
		) => void
	>(() => {});

	const {
		isFocused,
		isFocusedRef,
		initialThemeRef,
		paneInitialCwdRef,
		clearPaneInitialDataRef,
		workspaceCwdRef,
		handleFileLinkClickRef,
		setPaneNameRef,
		handleTerminalFocusRef,
		registerClearCallbackRef,
		unregisterClearCallbackRef,
		registerScrollToBottomCallbackRef,
		unregisterScrollToBottomCallbackRef,
		registerGetSelectionCallbackRef,
		unregisterGetSelectionCallbackRef,
		registerPasteCallbackRef,
		unregisterPasteCallbackRef,
		registerRefreshCallbackRef,
		unregisterRefreshCallbackRef,
	} = useTerminalRefs({
		paneId,
		tabId,
		focusedPaneId,
		terminalTheme,
		paneInitialCwd,
		clearPaneInitialData,
		workspaceCwd,
		handleFileLinkClick,
		setPaneName,
		setFocusedPane,
	});

	// Terminal restore logic
	const {
		isStreamReadyRef,
		didFirstRenderRef,
		pendingInitialStateRef,
		maybeApplyInitialState,
		flushPendingEvents,
	} = useTerminalRestore({
		paneId,
		xtermRef,
		fitAddonRef,
		pendingEventsRef,
		isAlternateScreenRef,
		isBracketedPasteRef,
		modeScanBufferRef,
		updateCwdFromData,
		updateModesFromData,
		onExitEvent: (exitCode, xterm, reason) =>
			handleTerminalExitRef.current(exitCode, xterm, reason),
		onErrorEvent: (event, xterm) => handleStreamErrorRef.current(event, xterm),
		onDisconnectEvent: (reason) =>
			setConnectionError(reason || "Connection to terminal daemon lost"),
	});

	// Cold restore handling
	const {
		isRestoredMode,
		setIsRestoredMode,
		setRestoredCwd,
		handleRetryConnection,
		handleStartShell,
	} = useTerminalColdRestore({
		paneId,
		tabId,
		workspaceId,
		xtermRef,
		isStreamReadyRef,
		isExitedRef,
		wasKilledByUserRef,
		isFocusedRef,
		didFirstRenderRef,
		pendingInitialStateRef,
		pendingEventsRef,
		createOrAttachRef,
		setConnectionError,
		setExitStatus,
		maybeApplyInitialState,
		flushPendingEvents,
		resetModes,
	});

	// Avoid effect re-runs: track overlay states via refs for input gating
	const isRestoredModeRef = useRef(isRestoredMode);
	isRestoredModeRef.current = isRestoredMode;
	const connectionErrorRef = useRef(connectionError);
	connectionErrorRef.current = connectionError;

	// Auto-retry connection with exponential backoff
	const retryCountRef = useRef(0);
	const MAX_RETRIES = 5;

	// Stream handling
	const { handleTerminalExit, handleStreamError, handleStreamData } =
		useTerminalStream({
			paneId,
			xtermRef,
			isStreamReadyRef,
			isExitedRef,
			wasKilledByUserRef,
			pendingEventsRef,
			setExitStatus,
			setConnectionError,
			updateModesFromData,
			updateCwdFromData,
		});

	// Populate handler refs for flushPendingEvents to use
	handleTerminalExitRef.current = handleTerminalExit;
	handleStreamErrorRef.current = handleStreamError;

	// Auto-retry when connection error is set
	useEffect(() => {
		if (!connectionError) return;
		if (isExitedRef.current) return;
		if (retryCountRef.current >= MAX_RETRIES) return;

		if (retryCountRef.current === 0) {
			xtermRef.current?.writeln(
				"\r\n\x1b[90m[Connection lost. Reconnecting...]\x1b[0m",
			);
		}

		const delay = Math.min(1000 * 2 ** retryCountRef.current, 10_000);
		retryCountRef.current++;

		const timeout = setTimeout(handleRetryConnection, delay);
		return () => clearTimeout(timeout);
	}, [connectionError, handleRetryConnection]);

	const { isSearchOpen, setIsSearchOpen } = useTerminalHotkeys({
		isFocused,
		xtermRef,
	});
	useEffect(() => {
		if (!isRestoredMode) return;
		handleStartShell();
	}, [isRestoredMode, handleStartShell]);
	const { xtermInstance, restartTerminal } = useTerminalLifecycle({
		paneId,
		tabIdRef,
		workspaceId,
		terminalRef,
		xtermRef,
		fitAddonRef,
		searchAddonRef,
		rendererRef,
		isExitedRef,
		wasKilledByUserRef,
		commandBufferRef,
		isFocusedRef,
		isRestoredModeRef,
		connectionErrorRef,
		initialThemeRef,
		workspaceCwdRef,
		handleFileLinkClickRef,
		handleUrlClickRef,
		paneInitialCwdRef,
		clearPaneInitialDataRef,
		setConnectionError,
		setExitStatus,
		setIsRestoredMode,
		setRestoredCwd,
		createOrAttachRef,
		writeRef,
		resizeRef,
		cancelCreateOrAttachRef,
		clearScrollbackRef,
		isStreamReadyRef,
		didFirstRenderRef,
		pendingInitialStateRef,
		maybeApplyInitialState,
		flushPendingEvents,
		pendingEventsRef,
		resetModes,
		isAlternateScreenRef,
		isBracketedPasteRef,
		setPaneNameRef,
		renameUnnamedWorkspaceRef,
		handleTerminalFocusRef,
		registerClearCallbackRef,
		unregisterClearCallbackRef,
		registerScrollToBottomCallbackRef,
		unregisterScrollToBottomCallbackRef,
		registerGetSelectionCallbackRef,
		unregisterGetSelectionCallbackRef,
		registerPasteCallbackRef,
		unregisterPasteCallbackRef,
		registerRefreshCallbackRef,
		unregisterRefreshCallbackRef,
		defaultRestartCommandRef,
	});

	// Stream event handler registration — the subscription itself lives in
	// v1TerminalCache and stays alive across mount/unmount cycles so data keeps
	// flowing to xterm even while the tab is hidden. Gated on xtermInstance so
	// it re-runs once the lifecycle hook has the cached terminal mounted.
	useEffect(() => {
		if (!xtermInstance) return;

		const queuedEvents = v1TerminalCache.registerHandlers(paneId, {
			onEvent: (event) => {
				if (connectionErrorRef.current && event.type === "data") {
					setConnectionError(null);
					retryCountRef.current = 0;
				}
				handleStreamData(event);
			},
			onError: (error) => {
				console.error("[Terminal] Stream subscription error:", {
					paneId,
					error: error instanceof Error ? error.message : String(error),
				});
				setConnectionError(
					error instanceof Error
						? error.message
						: "Connection to terminal lost",
				);
			},
		});

		// Process lifecycle events (exit, error, disconnect) that arrived while
		// this component was unmounted.
		for (const event of queuedEvents) {
			handleStreamData(event);
		}

		return () => {
			v1TerminalCache.unregisterHandlers(paneId);
		};
	}, [paneId, xtermInstance, handleStreamData, setConnectionError]);

	useEffect(() => {
		const xterm = xtermRef.current;
		if (!xterm || !terminalTheme) return;
		xterm.options.theme = terminalTheme;
	}, [terminalTheme]);

	const { data: fontSettings } = electronTrpc.settings.getFontSettings.useQuery(
		undefined,
		{
			staleTime: 30_000,
		},
	);

	// biome-ignore lint/correctness/useExhaustiveDependencies: resizeRef is a stable MutableRefObject — .current is read inside the callback, not a dependency
	useEffect(() => {
		if (!fontSettings) return;
		const family =
			fontSettings.terminalFontFamily || DEFAULT_TERMINAL_FONT_FAMILY;
		const size = fontSettings.terminalFontSize ?? DEFAULT_TERMINAL_FONT_SIZE;
		v1TerminalCache.updateAppearance(paneId, family, size, ({ cols, rows }) =>
			resizeRef.current({ paneId, cols, rows }),
		);
	}, [paneId, fontSettings, xtermInstance]);

	const terminalBg = terminalTheme?.background ?? getDefaultTerminalBg();

	const handleDragOver = (event: React.DragEvent) => {
		event.preventDefault();
		event.dataTransfer.dropEffect = "copy";
	};

	const handleDrop = async (event: React.DragEvent) => {
		event.preventDefault();
		// DataTransfer is only readable while the event is dispatching, so read
		// everything we need before the first await.
		const files = Array.from(event.dataTransfer.files);
		const plainText = event.dataTransfer.getData("text/plain");
		const uriListPaths: string[] = [];
		for (const line of event.dataTransfer
			.getData("text/uri-list")
			.split(/\r?\n/)) {
			if (!line.startsWith("file://")) continue;
			try {
				uriListPaths.push(decodeURIComponent(new URL(line).pathname));
			} catch {}
		}
		const candidates: Array<{ file: File | null; path: string | null }> =
			files.map((file) => ({
				file,
				path: window.webUtils.getPathForFile(file) || null,
			}));
		if (candidates.every((c) => !c.path)) {
			for (const path of uriListPaths) {
				candidates.push({ file: null, path });
			}
		}

		// A path is only trusted if it still points at a non-empty file. The
		// macOS screenshot thumbnail reports a temp path that may not be written
		// yet, or is gone once the thumbnail disappears.
		let existing = new Set<string>();
		const claimedPaths = candidates.flatMap((c) => (c.path ? [c.path] : []));
		if (claimedPaths.length > 0) {
			try {
				const result = await filterExistingFiles.mutateAsync({
					paths: claimedPaths,
				});
				existing = new Set(result.paths);
			} catch (error) {
				console.warn("[Terminal] Failed to verify dropped paths", error);
				existing = new Set(claimedPaths);
			}
		}

		// Anything without a usable path (file promises like the screenshot
		// thumbnail) is persisted to a temp file from its bytes.
		const filePaths: string[] = [];
		let failedSaves = 0;
		for (const { file, path } of candidates) {
			if (path && existing.has(path)) {
				filePaths.push(path);
				continue;
			}
			if (!file) continue;
			try {
				const saved = await saveDroppedFile.mutateAsync({
					base64: arrayBufferToBase64(await file.arrayBuffer()),
					extension:
						file.type.split("/")[1]?.replace(/[^a-z0-9]/gi, "") ||
						file.name
							.split(".")
							.pop()
							?.replace(/[^a-z0-9]/gi, "") ||
						"png",
				});
				filePaths.push(saved.path);
			} catch (error) {
				failedSaves += 1;
				console.warn("[Terminal] Failed to save dropped file", error);
			}
		}
		if (failedSaves > 0) {
			toast.error(
				failedSaves === 1
					? "Couldn't read the dropped file. Try dropping it again."
					: `Couldn't read ${failedSaves} dropped files. Try dropping them again.`,
			);
		}
		let text: string;
		let isNativeFileDrop = false;
		if (filePaths.length > 0) {
			// Native file drop (from Finder, etc.)
			text = shellEscapePaths(filePaths);
			isNativeFileDrop = true;
		} else {
			// Internal drag (from file tree) - path is in text/plain
			if (!plainText) return;
			text = shellEscapePaths([plainText]);
		}
		if (isExitedRef.current) return;
		// Native file drops (from Finder) are always wrapped in bracketed paste:
		// macOS modern shells (zsh/bash/fish) always support it, and Claude Code
		// requires it to recognize image paths. isBracketedPasteRef can be
		// transiently false due to mode-resync timing after idle, which would
		// silently break image drops without this guard.
		// Internal text drags still respect the mode flag.
		const data =
			isNativeFileDrop || isBracketedPasteRef.current
				? `\x1b[200~${text}\x1b[201~`
				: text;
		writeRef.current({ paneId, data });
	};

	// A freshly created terminal can be focused before its element is attached
	// and visible, so re-apply focus once the instance exists and layout settled.
	useEffect(() => {
		if (!xtermInstance || !isFocused) return;
		const frame = requestAnimationFrame(() => {
			if (document.hasFocus()) xtermInstance.focus();
		});
		return () => cancelAnimationFrame(frame);
	}, [xtermInstance, isFocused]);

	return (
		<div
			role="application"
			className="relative h-full w-full overflow-hidden"
			style={{ backgroundColor: terminalBg }}
			onMouseDown={() => xtermRef.current?.focus()}
			onDragOver={handleDragOver}
			onDrop={handleDrop}
		>
			<TerminalSearch
				searchAddon={searchAddonRef.current}
				isOpen={isSearchOpen}
				onClose={() => setIsSearchOpen(false)}
			/>
			<ScrollToBottomButton terminal={xtermInstance} />
			{exitStatus === "killed" &&
				!connectionError &&
				!isRestoredMode &&
				!isWorkspaceRunPane && (
					<SessionKilledOverlay onRestart={restartTerminal} />
				)}
			<div className="h-full w-full px-5 py-4">
				<div ref={terminalRef} className="h-full w-full" />
			</div>
		</div>
	);
};
