import { Button } from "@subsuperset/ui/button";
import { toast } from "@subsuperset/ui/sonner";
import { type ChangeEvent, useRef, useState } from "react";
import { HiOutlineArrowDownTray, HiOutlineArrowUpTray } from "react-icons/hi2";
import { ActionStatusIcon } from "renderer/components/ActionStatusIcon";
import { useSuccessFlash } from "renderer/hooks/useSuccessFlash";
import {
	SYSTEM_THEME_ID,
	useSetSystemThemePreference,
	useSetTheme,
	useSystemDarkThemeId,
	useSystemLightThemeId,
	useThemeId,
	useThemeStore,
} from "renderer/stores";
import {
	builtInThemes,
	darkTheme as defaultDarkTheme,
	lightTheme as defaultLightTheme,
	getTerminalColors,
	parseThemeConfigFile,
} from "shared/themes";
import { SystemThemeCard } from "../SystemThemeCard";
import { ThemeCard } from "../ThemeCard";

const MAX_THEME_FILE_SIZE = 256 * 1024; // 256 KB

export function ThemeSection() {
	const fileInputRef = useRef<HTMLInputElement>(null);
	const [isImporting, setIsImporting] = useState(false);
	const [importedCount, setImportedCount] = useState(0);
	const { isSuccess: isImported, flash: flashImported } = useSuccessFlash();
	const activeThemeId = useThemeId();
	const setTheme = useSetTheme();
	const activeTheme = useThemeStore((state) => state.activeTheme);
	const customThemes = useThemeStore((state) => state.customThemes);
	const upsertCustomThemes = useThemeStore((state) => state.upsertCustomThemes);
	const systemLightThemeId = useSystemLightThemeId();
	const systemDarkThemeId = useSystemDarkThemeId();
	const setSystemThemePreference = useSetSystemThemePreference();

	const allThemes = [...builtInThemes, ...customThemes];

	// Resolve system theme preference IDs to actual theme objects.
	// Fallback chain ensures we always get a theme with terminal colors.
	const systemLightTheme =
		allThemes.find((t) => t.id === systemLightThemeId) ??
		builtInThemes.find((t) => t.id === "light") ??
		defaultLightTheme;
	const systemDarkTheme =
		allThemes.find((t) => t.id === systemDarkThemeId) ??
		builtInThemes.find((t) => t.id === "dark") ??
		defaultDarkTheme;

	const handleImport = async (event: ChangeEvent<HTMLInputElement>) => {
		const file = event.target.files?.[0];
		event.target.value = "";
		if (!file) return;
		if (file.size > MAX_THEME_FILE_SIZE) {
			toast.error("Theme file too large", {
				description: "Maximum size is 256 KB.",
			});
			return;
		}

		setIsImporting(true);
		try {
			const content = await file.text();
			const parsed = parseThemeConfigFile(content);

			if (!parsed.ok) {
				toast.error("Failed to import theme file", {
					description: parsed.error,
				});
				return;
			}

			const summary = upsertCustomThemes(parsed.themes);
			const totalImported = summary.added + summary.updated;

			if (totalImported === 0) {
				toast.error("No themes were imported", {
					description:
						summary.skipped > 0
							? "All themes used reserved IDs (built-in or system)."
							: "The file did not contain any importable themes.",
				});
				return;
			}

			setImportedCount(totalImported);
			flashImported();

			if (parsed.issues.length > 0) {
				toast.warning("Some themes were skipped", {
					description: parsed.issues[0],
				});
			}
		} catch (error) {
			toast.error("Failed to import theme file", {
				description:
					error instanceof Error ? error.message : "Unable to read file",
			});
		} finally {
			setIsImporting(false);
		}
	};

	const handleDownloadBaseTheme = () => {
		const baseTheme = activeTheme ?? builtInThemes[0];
		if (!baseTheme) return;

		const baseConfig = {
			id: "my-custom-theme",
			name: "My Custom Theme",
			type: baseTheme.type,
			author: "You",
			description: "Custom Subsuperset theme",
			ui: baseTheme.ui,
			terminal: getTerminalColors(baseTheme),
		};

		const blob = new Blob([JSON.stringify(baseConfig, null, 2)], {
			type: "application/json",
		});
		const url = URL.createObjectURL(blob);
		const link = document.createElement("a");
		link.href = url;
		link.download = "subsuperset-theme-base.json";
		link.click();
		URL.revokeObjectURL(url);
	};

	return (
		<div>
			<div className="mb-4 flex flex-wrap items-start justify-between gap-3">
				<div>
					<h3 className="text-sm font-medium">Theme</h3>
				</div>
				<div className="flex flex-wrap items-center gap-2 justify-end">
					<input
						ref={fileInputRef}
						type="file"
						accept=".json,application/json"
						className="hidden"
						onChange={handleImport}
					/>
					<Button
						type="button"
						variant="secondary"
						size="sm"
						onClick={() => fileInputRef.current?.click()}
						disabled={isImporting}
					>
						<ActionStatusIcon
							Icon={HiOutlineArrowUpTray}
							isPending={isImporting}
							isSuccess={isImported}
							className="mr-1.5 h-4 w-4"
						/>
						{isImporting
							? "Importing..."
							: isImported
								? `Imported ${importedCount}`
								: "Import Theme"}
					</Button>
					<Button
						type="button"
						variant="outline"
						size="sm"
						onClick={handleDownloadBaseTheme}
					>
						<HiOutlineArrowDownTray className="mr-1.5 h-4 w-4" />
						Download Base File
					</Button>
				</div>
			</div>
			<div className="grid grid-cols-2 lg:grid-cols-3 gap-4 items-start">
				<SystemThemeCard
					isSelected={activeThemeId === SYSTEM_THEME_ID}
					onSelect={() => setTheme(SYSTEM_THEME_ID)}
					darkTheme={systemDarkTheme}
					lightTheme={systemLightTheme}
					allThemes={allThemes}
					onSystemThemePreferenceChange={setSystemThemePreference}
				/>
				{allThemes.map((theme) => (
					<ThemeCard
						key={theme.id}
						theme={theme}
						isSelected={activeThemeId === theme.id}
						onSelect={() => setTheme(theme.id)}
					/>
				))}
			</div>
		</div>
	);
}
