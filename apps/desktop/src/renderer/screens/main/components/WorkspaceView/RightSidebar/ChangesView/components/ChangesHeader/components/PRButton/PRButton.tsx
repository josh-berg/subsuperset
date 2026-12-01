import type { GitHubStatus } from "@subsuperset/local-db";
import {
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from "@subsuperset/ui/tooltip";
import { VscGitPullRequest, VscLoading } from "react-icons/vsc";
import { PRIcon } from "renderer/screens/main/components/PRIcon";
import { useCreateOrOpenPR } from "renderer/screens/main/hooks";

interface PRButtonProps {
	pr: GitHubStatus["pr"] | null;
	isLoading: boolean;
	canCreatePR: boolean;
	createPRBlockedReason: string | null;
	worktreePath: string;
	onRefresh: () => void;
}

export function PRButton({
	pr,
	isLoading,
	canCreatePR,
	createPRBlockedReason,
	worktreePath,
	onRefresh,
}: PRButtonProps) {
	const { createOrOpenPR, isPending: isCreateOrOpenPRPending } =
		useCreateOrOpenPR({
			worktreePath,
			onSuccess: onRefresh,
		});

	const isCreatePending = isCreateOrOpenPRPending;

	const handleCreatePR = () => createOrOpenPR();

	if (isLoading) {
		return (
			<VscLoading className="w-4 h-4 animate-spin text-muted-foreground" />
		);
	}

	if (!pr) {
		if (!canCreatePR) {
			return (
				<Tooltip>
					<TooltipTrigger asChild>
						<span className="flex items-center ml-auto text-muted-foreground/40">
							<VscGitPullRequest className="w-4 h-4" />
						</span>
					</TooltipTrigger>
					<TooltipContent side="top">
						{createPRBlockedReason ?? "Create Pull Request unavailable"}
					</TooltipContent>
				</Tooltip>
			);
		}

		return (
			<Tooltip>
				<TooltipTrigger asChild>
					<button
						type="button"
						className="flex items-center ml-auto hover:opacity-80 transition-opacity disabled:opacity-50"
						onClick={handleCreatePR}
						disabled={isCreatePending}
					>
						{isCreatePending ? (
							<VscLoading className="w-4 h-4 animate-spin text-muted-foreground" />
						) : (
							<VscGitPullRequest className="w-4 h-4 text-muted-foreground" />
						)}
					</button>
				</TooltipTrigger>
				<TooltipContent side="top">Create Pull Request</TooltipContent>
			</Tooltip>
		);
	}

	return (
		<a
			href={pr.url}
			target="_blank"
			rel="noopener noreferrer"
			className="flex items-center gap-1 ml-auto hover:opacity-80 transition-opacity"
		>
			<PRIcon state={pr.state} className="w-4 h-4" />
			<span className="text-xs text-muted-foreground font-mono">
				#{pr.number}
			</span>
		</a>
	);
}
