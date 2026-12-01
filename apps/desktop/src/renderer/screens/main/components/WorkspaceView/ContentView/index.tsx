import type { ExternalApp } from "@subsuperset/local-db";
import { useSidebarStore } from "renderer/stores/sidebar-state";
import { CollapsedGitActions } from "./components/CollapsedGitActions";
import { TabsContent } from "./TabsContent";
import { GroupStrip } from "./TabsContent/GroupStrip";

interface ContentViewProps {
	defaultExternalApp?: ExternalApp | null;
	onOpenInApp: () => void;
	isGitless?: boolean;
}

export function ContentView({
	defaultExternalApp,
	onOpenInApp,
	isGitless = false,
}: ContentViewProps) {
	const isSidebarOpen = useSidebarStore((s) => s.isSidebarOpen);
	const showGitActions = !isSidebarOpen && !isGitless;

	return (
		<div className="h-full flex flex-col gap-2 overflow-hidden">
			<div className="flex shrink-0 items-stretch gap-2">
				<div className="min-w-0 flex-1 overflow-hidden rounded-xl border border-border bg-background">
					<GroupStrip />
				</div>
				{showGitActions && (
					<div className="shrink-0 overflow-hidden rounded-xl border border-border bg-background">
						<CollapsedGitActions />
					</div>
				)}
			</div>
			<div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-border bg-background">
				<TabsContent
					defaultExternalApp={defaultExternalApp}
					onOpenInApp={onOpenInApp}
				/>
			</div>
		</div>
	);
}
