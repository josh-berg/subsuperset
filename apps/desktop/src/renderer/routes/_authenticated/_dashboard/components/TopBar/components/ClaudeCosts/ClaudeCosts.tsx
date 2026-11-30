import { Popover, PopoverContent, PopoverTrigger } from "@superset/ui/popover";
import { Tooltip, TooltipContent, TooltipTrigger } from "@superset/ui/tooltip";
import { useState } from "react";
import {
	HiOutlineArrowPath,
	HiOutlineExclamationTriangle,
	HiOutlineSparkles,
} from "react-icons/hi2";
import { electronTrpc } from "renderer/lib/electron-trpc";

const ERROR_MESSAGES = {
	no_credentials:
		"No Claude Code credentials found. Run `claude` and sign in to see spend.",
	unauthorized:
		"Claude Code token was rejected. Run `claude` to refresh your session.",
	rate_limited:
		"Rate limited by Anthropic. Showing last known spend; the token may also have expired, so run `claude` to refresh it.",
	network: "Couldn't reach Anthropic. Showing last known spend.",
} as const;

function formatMoney(
	minor: number,
	currency: string,
	exponent: number,
	compact = false,
) {
	const amount = minor / 10 ** exponent;
	try {
		return new Intl.NumberFormat(undefined, {
			style: "currency",
			currency,
			notation: compact ? "compact" : "standard",
			minimumFractionDigits: compact ? 0 : 2,
			maximumFractionDigits: compact ? 1 : 2,
		}).format(amount);
	} catch {
		return `${amount.toFixed(2)} ${currency}`;
	}
}

// The API has no reset field; the limit is monthly, so assume the start of
// the next calendar month, local time.
function nextMonthlyReset(now: Date): Date {
	return new Date(now.getFullYear(), now.getMonth() + 1, 1);
}

function formatDaysUntil(reset: Date, now: Date): string {
	const ms = reset.getTime() - now.getTime();
	const days = Math.floor(ms / 86_400_000);
	if (days >= 1) return `${days} ${days === 1 ? "day" : "days"} until reset`;
	const hours = Math.max(Math.floor(ms / 3_600_000), 0);
	return hours >= 1
		? `${hours} ${hours === 1 ? "hour" : "hours"} until reset`
		: "Resets within the hour";
}

// Fill/glow colors by how close the spend is to the limit.
function tone(fraction: number) {
	if (fraction >= 0.9)
		return {
			bar: "from-red-500 to-orange-400",
			glow: "shadow-[0_0_8px_rgba(239,68,68,0.55)]",
			text: "text-red-500",
		};
	if (fraction >= 0.7)
		return {
			bar: "from-amber-500 to-yellow-400",
			glow: "shadow-[0_0_8px_rgba(245,158,11,0.5)]",
			text: "text-amber-500",
		};
	return {
		bar: "from-emerald-500 to-teal-400",
		glow: "shadow-[0_0_8px_rgba(16,185,129,0.45)]",
		text: "text-emerald-500",
	};
}

function ProgressBar({
	fraction,
	className = "",
	showGlow = false,
}: {
	fraction: number;
	className?: string;
	showGlow?: boolean;
}) {
	const t = tone(fraction);
	const pct = Math.min(Math.max(fraction, 0), 1) * 100;
	return (
		<div
			role="progressbar"
			aria-valuemin={0}
			aria-valuemax={100}
			aria-valuenow={Math.round(pct)}
			className={`relative overflow-hidden rounded-full bg-muted-foreground/15 ${className}`}
		>
			<div
				className={`h-full rounded-full bg-gradient-to-r transition-[width] duration-700 ease-out ${t.bar} ${showGlow ? t.glow : ""}`}
				style={{ width: `${Math.max(pct, pct > 0 ? 3 : 0)}%` }}
			/>
		</div>
	);
}

export function ClaudeCosts() {
	const [open, setOpen] = useState(false);
	const [isRefreshing, setIsRefreshing] = useState(false);
	const utils = electronTrpc.useUtils();

	const { data: snapshot } = electronTrpc.claudeCosts.getSnapshot.useQuery(
		undefined,
		{ refetchInterval: 300_000 },
	);

	const refresh = async () => {
		setIsRefreshing(true);
		try {
			const fresh = await utils.claudeCosts.getSnapshot.fetch({ force: true });
			utils.claudeCosts.getSnapshot.setData(undefined, fresh);
		} finally {
			setIsRefreshing(false);
		}
	};

	const spend = snapshot?.spend ?? null;
	const error = snapshot?.error ?? null;

	const now = new Date();
	const reset = nextMonthlyReset(now);
	const resetLabel = reset.toLocaleString(undefined, {
		weekday: "short",
		month: "short",
		day: "numeric",
		hour: "numeric",
		minute: "2-digit",
	});

	const hasLimit = !!spend && spend.limitMinor > 0;
	const fraction = hasLimit ? spend.usedMinor / spend.limitMinor : 0;
	const t = tone(fraction);

	const used = spend
		? formatMoney(spend.usedMinor, spend.currency, spend.exponent)
		: null;
	const limit = hasLimit
		? formatMoney(spend.limitMinor, spend.currency, spend.exponent)
		: null;
	const remaining = hasLimit
		? formatMoney(
				Math.max(spend.limitMinor - spend.usedMinor, 0),
				spend.currency,
				spend.exponent,
			)
		: null;
	const pillUsed = spend
		? formatMoney(spend.usedMinor, spend.currency, spend.exponent, true)
		: null;
	const pillLimit = hasLimit
		? formatMoney(spend.limitMinor, spend.currency, spend.exponent, true)
		: null;

	return (
		<Popover open={open} onOpenChange={setOpen}>
			<Tooltip delayDuration={150}>
				<TooltipTrigger asChild>
					<PopoverTrigger asChild>
						<button
							type="button"
							className="no-drag flex shrink-0 items-center gap-2 h-6 whitespace-nowrap px-2 rounded-full border border-border/60 bg-secondary/50 hover:bg-secondary hover:border-border transition-all duration-150 ease-out focus:outline-none focus:ring-1 focus:ring-ring"
							aria-label="Claude spend"
						>
							<HiOutlineSparkles
								className={`h-3.5 w-3.5 shrink-0 ${spend && hasLimit ? t.text : "text-muted-foreground"}`}
							/>
							{pillUsed && (
								<span className="hidden md:flex shrink-0 items-center gap-2 whitespace-nowrap">
									{hasLimit && (
										<ProgressBar
											fraction={fraction}
											className="h-1.5 w-14 shrink-0"
										/>
									)}
									<span className="shrink-0 whitespace-nowrap text-xs font-medium tabular-nums text-muted-foreground">
										{pillUsed}
										{pillLimit && (
											<span className="opacity-60"> / {pillLimit}</span>
										)}
									</span>
								</span>
							)}
							{error && (
								<HiOutlineExclamationTriangle className="h-3.5 w-3.5 shrink-0 text-amber-500" />
							)}
						</button>
					</PopoverTrigger>
				</TooltipTrigger>
				{used && (
					<TooltipContent
						side="bottom"
						sideOffset={6}
						showArrow={false}
						className="md:hidden"
					>
						Claude spend: {used}
						{limit ? ` / ${limit}` : ""}
					</TooltipContent>
				)}
			</Tooltip>

			<PopoverContent align="start" className="w-[18rem] p-0 overflow-hidden">
				<div className="flex items-center justify-between px-3 pt-3">
					<h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
						Claude Spend
					</h4>
					<button
						type="button"
						onClick={refresh}
						disabled={isRefreshing}
						className="p-0.5 rounded hover:bg-muted transition-colors"
						aria-label="Refresh spend"
					>
						<HiOutlineArrowPath
							className={`h-3.5 w-3.5 text-muted-foreground ${isRefreshing ? "animate-spin" : ""}`}
						/>
					</button>
				</div>

				<div className="p-3 space-y-3">
					{error && (
						<div className="flex gap-1.5 text-[11px] text-amber-600 dark:text-amber-500">
							<HiOutlineExclamationTriangle className="h-3.5 w-3.5 shrink-0 mt-px" />
							<span>{ERROR_MESSAGES[error]}</span>
						</div>
					)}

					{spend ? (
						<>
							<div className="flex items-end justify-between">
								<div>
									<div className="text-2xl leading-none font-semibold tabular-nums text-foreground">
										{used}
									</div>
									<div className="mt-1 text-[11px] text-muted-foreground">
										{limit ? `of ${limit} limit` : "No spend limit"}
									</div>
								</div>
								{hasLimit && (
									<div
										className={`text-sm font-semibold tabular-nums ${t.text}`}
									>
										{Math.round(fraction * 100)}%
									</div>
								)}
							</div>

							{hasLimit && (
								<>
									<ProgressBar
										fraction={fraction}
										className="h-2.5 w-full"
										showGlow
									/>
									<div className="flex justify-between text-[10px] text-muted-foreground tabular-nums">
										<span>{used} used</span>
										<span>{remaining} left</span>
									</div>
								</>
							)}

							<div className="flex items-baseline justify-between border-t border-border pt-2 text-[11px]">
								<span className="text-muted-foreground">
									{formatDaysUntil(reset, now)}
								</span>
								<span
									className="font-medium tabular-nums text-foreground/80"
									title="Estimated: the limit is monthly, so this assumes midnight at the start of next month (local time)."
								>
									{resetLabel}
								</span>
							</div>

							{!spend.enabled && (
								<p className="text-[10px] text-muted-foreground">
									Usage credits aren't enabled for this account.
								</p>
							)}
							{snapshot?.stale && (
								<p className="text-[10px] text-muted-foreground">
									Last updated{" "}
									{new Date(snapshot.fetchedAt).toLocaleTimeString()}
								</p>
							)}
						</>
					) : (
						!error && (
							<div className="py-2 text-center text-xs text-muted-foreground">
								Loading...
							</div>
						)
					)}
				</div>
			</PopoverContent>
		</Popover>
	);
}
