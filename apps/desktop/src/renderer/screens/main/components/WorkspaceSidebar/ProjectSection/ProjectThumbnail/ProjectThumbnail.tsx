import { cn } from "@subsuperset/ui/utils";
import { useState } from "react";
import { LuNetwork } from "react-icons/lu";
import { PROJECT_COLOR_DEFAULT } from "shared/constants/project-colors";
import { hexToRgba, isCustomColor } from "../utils/projectColor";
import {
	parseProjectIcon,
	useProjectIconComponent,
} from "../utils/projectIcon";

interface ProjectThumbnailProps {
	projectId: string;
	projectName: string;
	projectColor: string;
	hideImage?: boolean;
	iconUrl?: string | null;
	iconLetter?: string | null;
	isFeatureProject?: boolean;
	className?: string;
}

export function ProjectThumbnail({
	projectName,
	projectColor,
	hideImage,
	iconUrl,
	iconLetter,
	isFeatureProject = false,
	className,
}: ProjectThumbnailProps) {
	const [iconError, setIconError] = useState(false);

	const iconName = parseProjectIcon(iconLetter);
	const PickedIcon = useProjectIconComponent(iconName);

	const displayLetter =
		iconLetter?.trim() && !iconName
			? iconLetter.trim().toUpperCase().slice(0, 3)
			: projectName.charAt(0).toUpperCase();
	// Shrink the letters as the abbreviation grows so they always fit the box
	// The box grows horizontally (min-w-6, px-1) so two and three character
	// abbreviations are legible instead of being squeezed into a square.
	const letterSizeClass =
		displayLetter.length >= 3
			? "text-[10px] tracking-tight"
			: displayLetter.length === 2
				? "text-[11px] tracking-tight"
				: "text-xs";
	const hasCustomColor = isCustomColor(projectColor);
	const shouldUseTransparentIconFrame = projectColor === PROJECT_COLOR_DEFAULT;

	// Border: gray by default, custom color with slight transparency when set
	const borderClasses = cn(
		"border-[1.5px]",
		hasCustomColor ? undefined : "border-border",
	);
	const borderStyle = hasCustomColor
		? { borderColor: hexToRgba(projectColor, 0.6) }
		: undefined;

	// Priority 1: Show project icon if available
	if (iconUrl && !iconError && !hideImage) {
		return (
			<div
				className={cn(
					"relative size-6 rounded overflow-hidden flex-shrink-0",
					!shouldUseTransparentIconFrame && "bg-muted",
					!shouldUseTransparentIconFrame && borderClasses,
					shouldUseTransparentIconFrame && "p-[1.5px]",
					className,
				)}
				style={borderStyle}
			>
				<img
					src={iconUrl}
					alt={`${projectName} icon`}
					className="size-full object-cover"
					onError={() => setIconError(true)}
				/>
			</div>
		);
	}

	// Fallback: show first letter
	const fallbackStyle = hasCustomColor
		? {
				borderColor: hexToRgba(projectColor, 0.6),
				backgroundColor: hexToRgba(projectColor, 0.15),
				color: projectColor,
			}
		: borderStyle;

	return (
		<div
			className={cn(
				"h-6 min-w-6 px-1 rounded flex items-center justify-center flex-shrink-0",
				"font-semibold tabular-nums",
				letterSizeClass,
				hasCustomColor ? undefined : "bg-muted text-muted-foreground",
				borderClasses,
				className,
			)}
			style={fallbackStyle}
		>
			{isFeatureProject ? (
				<LuNetwork className="size-3.5" strokeWidth={1.75} />
			) : iconName ? (
				PickedIcon && <PickedIcon className="size-3.5" />
			) : (
				displayLetter
			)}
		</div>
	);
}
