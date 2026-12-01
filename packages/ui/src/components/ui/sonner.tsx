"use client";

import {
	CircleCheckIcon,
	InfoIcon,
	Loader2Icon,
	OctagonXIcon,
	TriangleAlertIcon,
} from "lucide-react";
import { useTheme } from "next-themes";
import { Toaster as Sonner, type ToasterProps, toast } from "sonner";

const Toaster = ({ ...props }: ToasterProps) => {
	const { theme = "system" } = useTheme();

	return (
		<Sonner
			theme={theme as ToasterProps["theme"]}
			className="toaster group"
			icons={{
				success: <CircleCheckIcon className="size-4 text-ok" />,
				info: <InfoIcon className="size-4 text-muted-foreground" />,
				warning: <TriangleAlertIcon className="size-4 text-warn" />,
				error: <OctagonXIcon className="size-4 text-bad" />,
				loading: (
					<Loader2Icon className="size-4 animate-spin text-muted-foreground" />
				),
			}}
			toastOptions={{
				style: {
					userSelect: "text",
					WebkitUserSelect: "text",
				},
				classNames: {
					toast: "rounded-md! border! shadow-md! gap-2.5! p-3!",
					title: "text-xs! font-medium! text-popover-foreground!",
					description:
						"text-xs! text-muted-foreground! overflow-y-auto max-h-[60dvh]",
					closeButton:
						"bg-popover! border-border! text-muted-foreground! hover:bg-accent! hover:text-accent-foreground!",
					actionButton:
						"bg-primary! text-primary-foreground! rounded-md! text-xs!",
					cancelButton:
						"bg-secondary! text-secondary-foreground! rounded-md! text-xs!",
				},
			}}
			style={
				{
					"--normal-bg": "var(--popover)",
					"--normal-text": "var(--popover-foreground)",
					"--normal-border": "var(--border)",
					"--border-radius": "var(--radius-md)",
				} as React.CSSProperties
			}
			{...props}
		/>
	);
};

export { Toaster, toast };
