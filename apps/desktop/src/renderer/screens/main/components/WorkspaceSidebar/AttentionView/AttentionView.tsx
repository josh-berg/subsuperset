import { cn } from "@superset/ui/utils";
import { useNavigate } from "@tanstack/react-router";
import { navigateToWorkspace } from "renderer/routes/_authenticated/_dashboard/utils/workspace-navigation";
import { useTabsStore } from "renderer/stores/tabs/store";
import { PROJECT_COLOR_DEFAULT } from "shared/constants/project-colors";
import type { AttentionAvatar } from "../hooks/useAttentionGroups";
import { ProjectThumbnail } from "../ProjectSection/ProjectThumbnail";
import type {
	AttentionGroup,
	AttentionItem,
	AttentionStatus,
} from "../utils/getAttentionGroups";

interface AttentionViewProps {
	groups: AttentionGroup[];
	idleCount: number;
	avatars: Map<string, AttentionAvatar>;
}

const GROUP_STYLE: Record<
	AttentionStatus,
	{ title: string; dot: string; card: string; title_: string }
> = {
	permission: {
		title: "Needs your input",
		dot: "bg-red-500",
		card: "border-red-500/40",
		title_: "text-red-400",
	},
	review: {
		title: "Ready for review",
		dot: "bg-green-500",
		card: "border-border",
		title_: "text-green-400",
	},
	working: {
		title: "Working",
		dot: "bg-amber-500",
		card: "border-border",
		title_: "text-amber-400",
	},
};

const LONG_WAIT_MINUTES = 15;

function formatMinutes(minutes: number | null): string {
	if (minutes === null) return "";
	if (minutes < 1) return "now";
	if (minutes < 60) return `${minutes}m`;
	const hours = Math.floor(minutes / 60);
	return `${hours}h ${minutes % 60}m`;
}

function AttentionRow({
	item,
	status,
	avatar,
}: {
	item: AttentionItem;
	status: AttentionStatus;
	avatar: AttentionAvatar | undefined;
}) {
	const navigate = useNavigate();
	const clearWorkspaceAttentionStatus = useTabsStore(
		(s) => s.clearWorkspaceAttentionStatus,
	);
	const isLongWait =
		status === "permission" &&
		item.minutesInState !== null &&
		item.minutesInState >= LONG_WAIT_MINUTES;

	return (
		<button
			type="button"
			onClick={() => {
				clearWorkspaceAttentionStatus(item.id);
				navigateToWorkspace(item.id, navigate);
			}}
			className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-accent/50"
		>
			<ProjectThumbnail
				projectId={item.projectId}
				projectName={avatar?.projectName ?? item.projectName}
				projectColor={avatar?.projectColor ?? PROJECT_COLOR_DEFAULT}
				iconUrl={avatar?.iconUrl}
				iconLetter={avatar?.iconLetter}
				hideImage={avatar?.hideImage}
				className="shrink-0"
			/>
			<span className="min-w-0 flex-1 truncate text-sm" title={item.name}>
				{item.name}
			</span>
			{item.sessionCount > 1 && (
				<span className="shrink-0 text-[10px] text-muted-foreground">
					{item.sessionCount} sessions
				</span>
			)}
			{item.minutesInState !== null && (
				<span
					className={cn(
						"shrink-0 text-[11px] tabular-nums",
						isLongWait ? "text-red-400" : "text-muted-foreground",
					)}
				>
					{formatMinutes(item.minutesInState)}
				</span>
			)}
		</button>
	);
}

/** Sidebar body for the Attention tab: only live agents, most urgent first. */
export function AttentionView({
	groups,
	idleCount,
	avatars,
}: AttentionViewProps) {
	if (groups.length === 0) {
		return (
			<div className="flex h-32 flex-col items-center justify-center px-4 text-center text-sm text-muted-foreground">
				<span>No agents need you</span>
				<span className="mt-1 text-xs">
					Agents that are working, waiting, or ready will show up here
				</span>
			</div>
		);
	}

	return (
		<div className="flex flex-col gap-2 px-2 py-2">
			{groups.map((group) => {
				const style = GROUP_STYLE[group.status];
				return (
					<section
						key={group.status}
						className={cn(
							"rounded-xl border bg-background/40 p-1 shadow-sm",
							style.card,
						)}
					>
						<header className="flex items-center gap-1.5 px-2 pt-1 pb-0.5">
							<span className={cn("size-1.5 rounded-full", style.dot)} />
							<span
								className={cn(
									"text-[11px] font-semibold uppercase tracking-wider",
									style.title_,
								)}
							>
								{style.title}
							</span>
							<span className="text-[11px] text-muted-foreground">
								{group.items.length}
							</span>
						</header>
						{group.items.map((item) => (
							<AttentionRow
								key={item.id}
								item={item}
								status={group.status}
								avatar={avatars.get(item.id)}
							/>
						))}
					</section>
				);
			})}
			{idleCount > 0 && (
				<p className="px-2 text-[11px] text-muted-foreground/70">
					{idleCount} idle {idleCount === 1 ? "workspace" : "workspaces"} hidden
				</p>
			)}
		</div>
	);
}
