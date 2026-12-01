import { Button } from "@subsuperset/ui/button";
import {
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from "@subsuperset/ui/tooltip";
import { cn } from "@subsuperset/ui/utils";
import { LuDiff } from "react-icons/lu";
import { HotkeyLabel } from "renderer/hotkeys";
import { useSidebarStore } from "renderer/stores";

export function SidebarControl() {
	const isSidebarOpen = useSidebarStore((s) => s.isSidebarOpen);
	const toggleSidebar = useSidebarStore((s) => s.toggleSidebar);

	return (
		<Tooltip>
			<TooltipTrigger asChild>
				<Button
					variant="ghost"
					size="sm"
					onClick={toggleSidebar}
					aria-label={isSidebarOpen ? "Hide Code Sidebar" : "Show Code Sidebar"}
					aria-pressed={isSidebarOpen}
					className={cn(
						"no-drag gap-1.5 h-7 px-2 rounded-lg border border-border",
						isSidebarOpen
							? "font-semibold text-foreground bg-accent"
							: "bg-card/60 text-muted-foreground hover:bg-accent/50 hover:text-foreground",
					)}
				>
					<LuDiff className="size-3" />
					<span className="text-xs">Code</span>
				</Button>
			</TooltipTrigger>
			<TooltipContent side="bottom" showArrow={false}>
				<HotkeyLabel label="Open Code Sidebar" id="TOGGLE_SIDEBAR" />
			</TooltipContent>
		</Tooltip>
	);
}
