import { Button } from "@subsuperset/ui/button";
import {
	Dialog,
	DialogContent,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@subsuperset/ui/dialog";
import { Input } from "@subsuperset/ui/input";
import { Label } from "@subsuperset/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@subsuperset/ui/tabs";
import { useEffect, useState } from "react";
import { formatProjectIcon, parseProjectIcon } from "../utils/projectIcon";
import { IconPicker } from "./components/IconPicker";

interface SetAbbreviationDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	currentAbbreviation: string | null;
	onSetAbbreviation: (abbreviation: string | null) => void;
}

export function SetAbbreviationDialog({
	open,
	onOpenChange,
	currentAbbreviation,
	onSetAbbreviation,
}: SetAbbreviationDialogProps) {
	const currentIcon = parseProjectIcon(currentAbbreviation);
	const [tab, setTab] = useState<"abbreviation" | "icon">("abbreviation");
	const [value, setValue] = useState("");
	const [iconName, setIconName] = useState<string | null>(null);

	useEffect(() => {
		if (open) {
			setTab(currentIcon ? "icon" : "abbreviation");
			setValue(currentIcon ? "" : (currentAbbreviation ?? ""));
			setIconName(currentIcon);
		}
	}, [open, currentAbbreviation, currentIcon]);

	const handleSave = () => {
		if (tab === "icon") {
			onSetAbbreviation(iconName ? formatProjectIcon(iconName) : null);
		} else {
			onSetAbbreviation(value.trim().toUpperCase() || null);
		}
		onOpenChange(false);
	};

	const handleClear = () => {
		onSetAbbreviation(null);
		onOpenChange(false);
	};

	return (
		<Dialog open={open} onOpenChange={onOpenChange} modal={true}>
			<DialogContent className="max-w-md">
				<DialogHeader>
					<DialogTitle>Set Project Icon</DialogTitle>
				</DialogHeader>
				<Tabs value={tab} onValueChange={(v) => setTab(v as typeof tab)}>
					<TabsList className="grid w-full grid-cols-2">
						<TabsTrigger value="abbreviation">Abbreviation</TabsTrigger>
						<TabsTrigger value="icon">Icon</TabsTrigger>
					</TabsList>
					<TabsContent value="abbreviation" className="space-y-2 pt-2">
						<Label htmlFor="abbreviation-input">
							Abbreviation (1–3 characters)
						</Label>
						<Input
							id="abbreviation-input"
							value={value}
							onChange={(e) => setValue(e.target.value.slice(0, 3))}
							onKeyDown={(e) => {
								if (e.key === "Enter") handleSave();
							}}
							placeholder="e.g. VID"
							className="uppercase text-center"
							maxLength={3}
							autoFocus
						/>
					</TabsContent>
					<TabsContent value="icon" className="pt-2">
						<IconPicker selected={iconName} onSelect={setIconName} />
					</TabsContent>
				</Tabs>
				<DialogFooter>
					<Button variant="ghost" onClick={handleClear} className="mr-auto">
						Clear
					</Button>
					<Button variant="outline" onClick={() => onOpenChange(false)}>
						Cancel
					</Button>
					<Button onClick={handleSave}>Save</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
