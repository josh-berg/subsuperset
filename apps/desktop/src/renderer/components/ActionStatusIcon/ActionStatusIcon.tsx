import { cn } from "@subsuperset/ui/utils";
import type { ComponentType } from "react";
import { VscCheck, VscLoading } from "react-icons/vsc";

interface ActionStatusIconProps {
	isPending: boolean;
	isSuccess: boolean;
	/** Idle icon. When omitted, nothing renders while idle. */
	Icon?: ComponentType<{ className?: string }>;
	className?: string;
}

/**
 * Icon for inline action feedback: spinner while pending, green check on
 * success, otherwise the idle icon.
 */
export function ActionStatusIcon({
	isPending,
	isSuccess,
	Icon,
	className,
}: ActionStatusIconProps) {
	if (isPending) {
		return <VscLoading className={cn(className, "animate-spin")} />;
	}
	if (isSuccess) {
		return <VscCheck className={cn(className, "text-ok")} />;
	}
	return Icon ? <Icon className={className} /> : null;
}
