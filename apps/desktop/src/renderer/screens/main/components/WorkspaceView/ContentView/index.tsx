import type { ExternalApp } from "@superset/local-db";
import { TabsContent } from "./TabsContent";
import { GroupStrip } from "./TabsContent/GroupStrip";

interface ContentViewProps {
	defaultExternalApp?: ExternalApp | null;
	onOpenInApp: () => void;
}

export function ContentView({
	defaultExternalApp,
	onOpenInApp,
}: ContentViewProps) {
	return (
		<div className="h-full flex flex-col gap-2 overflow-hidden">
			<div className="shrink-0 overflow-hidden rounded-xl border border-border bg-background shadow-sm">
				<GroupStrip />
			</div>
			<div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-border bg-background shadow-sm">
				<TabsContent
					defaultExternalApp={defaultExternalApp}
					onOpenInApp={onOpenInApp}
				/>
			</div>
		</div>
	);
}
