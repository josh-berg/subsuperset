import { cn } from "@superset/ui/utils";
import type { SidebarTab } from "renderer/stores/workspace-sidebar-state";

interface SidebarTabsProps {
	value: SidebarTab;
	onChange: (tab: SidebarTab) => void;
	/** Workspaces whose agent is waiting on the user. */
	needsInputCount: number;
	/** Workspaces whose agent finished and is ready to review. */
	readyCount: number;
}

function Badge({
	count,
	className,
	label,
}: {
	count: number;
	className: string;
	label: string;
}) {
	if (count === 0) return null;
	return (
		<span
			role="img"
			aria-label={`${count} ${label}`}
			className={cn(
				"min-w-5 rounded-full px-1.5 text-center text-xs font-semibold leading-5 text-white",
				className,
			)}
		>
			{count}
		</span>
	);
}

/** Segmented control that switches the sidebar between Projects and Attention. */
export function SidebarTabs({
	value,
	onChange,
	needsInputCount,
	readyCount,
}: SidebarTabsProps) {
	const tabClass = (active: boolean) =>
		cn(
			"flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2 text-sm font-medium transition-colors select-none",
			active
				? "bg-background text-foreground shadow-sm ring-1 ring-border"
				: "text-muted-foreground hover:text-foreground",
		);

	return (
		<div
			role="tablist"
			aria-label="Sidebar view"
			className="mx-2 mt-2 mb-2 flex gap-1 rounded-2xl border border-border bg-card/60 p-1.5"
		>
			<button
				type="button"
				role="tab"
				aria-selected={value === "projects"}
				className={tabClass(value === "projects")}
				onClick={() => onChange("projects")}
			>
				Projects
			</button>
			<button
				type="button"
				role="tab"
				aria-selected={value === "attention"}
				className={tabClass(value === "attention")}
				onClick={() => onChange("attention")}
			>
				Attention
				<Badge
					count={needsInputCount}
					label="waiting for input"
					className="bg-red-500"
				/>
				<Badge
					count={readyCount}
					label="ready for review"
					className="bg-green-600"
				/>
			</button>
		</div>
	);
}
