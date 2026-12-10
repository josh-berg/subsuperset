import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@subsuperset/ui/dropdown-menu";
import { cn } from "@subsuperset/ui/utils";
import { useContext, useEffect, useRef, useState } from "react";
import { LuChevronRight, LuEllipsis, LuPlus } from "react-icons/lu";
import { electronTrpc } from "renderer/lib/electron-trpc";
import { useTicketActions } from "renderer/react-query/workspaces";
import { useOpenNewWorkspaceModal } from "renderer/stores/new-workspace-modal";
import { useWorkspaceSidebarStore } from "renderer/stores/workspace-sidebar-state";
import type { AttentionAvatar } from "../../../hooks/useAttentionGroups";
import type { TicketViewModel } from "../../../hooks/useTickets";
import { SidebarGitDataContext } from "../../../providers/SidebarGitDataProvider";
import { buildJiraUrl } from "../../../utils/buildJiraUrl";
import type { AttentionStatus } from "../../../utils/getAttentionGroups";
import { moveTicketMember } from "../../../utils/moveTicketMember";
import {
	summarizeTicketProgress,
	type TicketPrState,
} from "../../../utils/summarizeTicketProgress";
import { CloseTicketDialog } from "./components/CloseTicketDialog";
import { TicketMemberRow } from "./components/TicketMemberRow";
import { TicketProgressStrip } from "./components/TicketProgressStrip";

interface TicketCardProps {
	ticket: TicketViewModel;
	/** Every repo, so the plus control can offer repos the ticket lacks. */
	repos: Array<{ id: string; name: string }>;
	statusByWorkspace: Map<string, AttentionStatus>;
	avatars: Map<string, AttentionAvatar>;
}

type EditField = "name" | "jira" | null;

function InlineInput({
	initial,
	placeholder,
	onCommit,
	onCancel,
	className,
}: {
	initial: string;
	placeholder: string;
	onCommit: (value: string) => void;
	onCancel: () => void;
	className?: string;
}) {
	const ref = useRef<HTMLInputElement>(null);
	useEffect(() => {
		ref.current?.focus();
		ref.current?.select();
	}, []);
	return (
		<input
			ref={ref}
			defaultValue={initial}
			placeholder={placeholder}
			className={cn(
				"min-w-0 rounded bg-background px-1 text-xs outline-none ring-1 ring-border",
				className,
			)}
			onBlur={(e) => onCommit(e.currentTarget.value)}
			onKeyDown={(e) => {
				if (e.key === "Enter") onCommit(e.currentTarget.value);
				if (e.key === "Escape") onCancel();
			}}
		/>
	);
}

/**
 * Pinned ticket: a label over workspaces in several repos with a pull request
 * progress strip. Members also stay in their own repo's list.
 */
export function TicketCard({
	ticket,
	repos,
	statusByWorkspace,
	avatars,
}: TicketCardProps) {
	const isCollapsed = useWorkspaceSidebarStore((s) =>
		s.collapsedTicketIds.includes(ticket.id),
	);
	const toggleCollapsed = useWorkspaceSidebarStore(
		(s) => s.toggleTicketCollapsed,
	);
	const ticketActions = useTicketActions();
	const openModal = useOpenNewWorkspaceModal();
	const batch = useContext(SidebarGitDataContext);
	const utils = electronTrpc.useUtils();
	const { data: jiraUrlTemplate } =
		electronTrpc.settings.getJiraUrlTemplate.useQuery();
	const openUrl = electronTrpc.external.openUrl.useMutation();
	const [editing, setEditing] = useState<EditField>(null);
	const [showCloseDialog, setShowCloseDialog] = useState(false);

	const jiraUrl = buildJiraUrl(jiraUrlTemplate, ticket.jiraKey);

	const handleMoveMember = (draggedId: string, targetId: string) => {
		const ids = ticket.members.map((m) => m.workspaceId);
		const next = moveTicketMember(ids, draggedId, targetId);
		if (next === ids) return;
		// Optimistic: reflect the new order immediately.
		utils.workspaces.listTickets.setData(undefined, (tickets) =>
			tickets?.map((t) =>
				t.id === ticket.id ? { ...t, memberOrder: JSON.stringify(next) } : t,
			),
		);
		void ticketActions.setMemberOrder({ id: ticket.id, workspaceIds: next });
	};

	const isEditingName = editing === "name";
	const isEditingJira = editing === "jira";

	const prStates: TicketPrState[] = ticket.members.map(
		(member) => batch?.[member.workspaceId]?.pr?.state ?? "none",
	);
	const progress = summarizeTicketProgress(prStates);
	const needsInput = ticket.members.filter(
		(m) => statusByWorkspace.get(m.workspaceId) === "permission",
	).length;
	const ready = ticket.members.filter(
		(m) => statusByWorkspace.get(m.workspaceId) === "review",
	).length;
	const working = ticket.members.filter(
		(m) => statusByWorkspace.get(m.workspaceId) === "working",
	).length;

	const availableRepos = repos.filter((r) => !ticket.projectIds.includes(r.id));

	const finishRename = (value: string) => {
		const name = value.trim();
		setEditing(null);
		if (name && name !== ticket.name) {
			void ticketActions.rename({ id: ticket.id, name });
		}
	};

	const finishJira = (value: string) => {
		setEditing(null);
		const jiraKey = value.trim() || null;
		if (jiraKey !== ticket.jiraKey) {
			void ticketActions.setJiraKey({ id: ticket.id, jiraKey });
		}
	};

	return (
		<section className="relative mx-2 overflow-hidden rounded-xl border border-border bg-card">
			<span
				className="absolute inset-y-2 left-1.5 w-1 rounded-full"
				style={{ backgroundColor: ticket.color }}
			/>
			<header className="flex items-center gap-1 py-1.5 pr-1.5 pl-4">
				<button
					type="button"
					onClick={() => toggleCollapsed(ticket.id)}
					aria-expanded={!isCollapsed}
					aria-label={isCollapsed ? "Expand ticket" : "Collapse ticket"}
					className="text-muted-foreground hover:text-foreground"
				>
					<LuChevronRight
						className={cn(
							"size-3.5 transition-transform",
							!isCollapsed && "rotate-90",
						)}
					/>
				</button>
				{isEditingName ? (
					<InlineInput
						initial={ticket.name}
						placeholder="Ticket name"
						onCommit={finishRename}
						onCancel={() => setEditing(null)}
						className="flex-1"
					/>
				) : (
					<button
						type="button"
						onDoubleClick={() => setEditing("name")}
						onClick={() => toggleCollapsed(ticket.id)}
						className="min-w-0 flex-1 truncate text-left text-sm font-medium"
						title={ticket.name}
					>
						{ticket.name}
					</button>
				)}
				{isEditingJira ? (
					<InlineInput
						initial={ticket.jiraKey ?? ""}
						placeholder="ABC-123"
						onCommit={finishJira}
						onCancel={() => setEditing(null)}
						className="w-20"
					/>
				) : (
					ticket.jiraKey &&
					(jiraUrl ? (
						<button
							type="button"
							onClick={() => openUrl.mutate(jiraUrl)}
							title={`Open ${ticket.jiraKey} in Jira`}
							className="shrink-0 rounded bg-muted px-1 text-[10px] text-muted-foreground hover:text-foreground hover:underline"
						>
							{ticket.jiraKey}
						</button>
					) : (
						<span
							className="shrink-0 rounded bg-muted px-1 text-[10px] text-muted-foreground"
							title="Set a Jira URL in Settings > Git to make this a link"
						>
							{ticket.jiraKey}
						</span>
					))
				)}
				<DropdownMenu>
					<DropdownMenuTrigger asChild>
						<button
							type="button"
							aria-label="Add a worktree to this ticket"
							disabled={availableRepos.length === 0}
							className="rounded p-0.5 text-muted-foreground hover:text-foreground disabled:opacity-30"
						>
							<LuPlus className="size-3.5" />
						</button>
					</DropdownMenuTrigger>
					<DropdownMenuContent align="end">
						{availableRepos.map((repo) => (
							<DropdownMenuItem
								key={repo.id}
								onSelect={() =>
									openModal(repo.id, {
										skipProjectStep: true,
										ticketId: ticket.id,
									})
								}
							>
								New worktree in {repo.name}
							</DropdownMenuItem>
						))}
					</DropdownMenuContent>
				</DropdownMenu>
				<DropdownMenu>
					<DropdownMenuTrigger asChild>
						<button
							type="button"
							aria-label="Ticket options"
							className="rounded p-0.5 text-muted-foreground hover:text-foreground"
						>
							<LuEllipsis className="size-3.5" />
						</button>
					</DropdownMenuTrigger>
					<DropdownMenuContent align="end">
						<DropdownMenuItem onSelect={() => setEditing("name")}>
							Rename
						</DropdownMenuItem>
						<DropdownMenuItem onSelect={() => setEditing("jira")}>
							{ticket.jiraKey ? "Edit Jira key" : "Add Jira key"}
						</DropdownMenuItem>
						<DropdownMenuSeparator />
						<DropdownMenuItem
							onSelect={() => void ticketActions.delete(ticket.id)}
						>
							Ungroup ticket
						</DropdownMenuItem>
						<DropdownMenuItem onSelect={() => setShowCloseDialog(true)}>
							Close ticket...
						</DropdownMenuItem>
					</DropdownMenuContent>
				</DropdownMenu>
			</header>
			<div className="space-y-1 pr-3 pb-1.5 pl-4">
				<TicketProgressStrip states={prStates} />
				<p className="truncate text-[11px] text-muted-foreground">
					{progress.summary}
					{needsInput > 0 && (
						<span className="text-bad"> · {needsInput} needs input</span>
					)}
					{ready > 0 && <span className="text-ok"> · {ready} ready</span>}
					{working > 0 && (
						<span className="text-warn"> · {working} working</span>
					)}
				</p>
			</div>
			{!isCollapsed && (
				<div className="space-y-0.5 pr-1.5 pb-1.5 pl-3.5">
					{ticket.members.map((member, index) => (
						<TicketMemberRow
							key={member.workspaceId}
							workspaceId={member.workspaceId}
							projectId={member.projectId}
							name={member.name}
							projectName={member.projectName}
							avatar={avatars.get(member.workspaceId)}
							status={statusByWorkspace.get(member.workspaceId)}
							ticketId={ticket.id}
							index={index}
							onMove={handleMoveMember}
						/>
					))}
				</div>
			)}
			<CloseTicketDialog
				ticket={ticket}
				open={showCloseDialog}
				onOpenChange={setShowCloseDialog}
			/>
		</section>
	);
}
