import { Input } from "@subsuperset/ui/input";
import { cn } from "@subsuperset/ui/utils";
import { useDeferredValue, useEffect, useMemo, useState } from "react";
import {
	getIconPackKey,
	ICON_PACKS,
	type IconPack,
	type IconPackKey,
	loadIconPack,
} from "../../../utils/projectIcon";

const MAX_RESULTS = 120;

interface IconPickerProps {
	selected: string | null;
	onSelect: (name: string) => void;
}

export function IconPicker({ selected, onSelect }: IconPickerProps) {
	const [packKey, setPackKey] = useState<IconPackKey>(
		(selected && getIconPackKey(selected)) || "Lu",
	);
	const [pack, setPack] = useState<IconPack | null>(null);
	const [query, setQuery] = useState("");
	const deferredQuery = useDeferredValue(query);

	useEffect(() => {
		let cancelled = false;
		setPack(null);
		loadIconPack(packKey).then((loaded) => {
			if (!cancelled) setPack(loaded);
		});
		return () => {
			cancelled = true;
		};
	}, [packKey]);

	const { names, total } = useMemo(() => {
		if (!pack) return { names: [] as string[], total: 0 };
		const q = deferredQuery.trim().toLowerCase().replace(/\s+/g, "");
		const matches = Object.keys(pack).filter(
			(name) =>
				name.startsWith(packKey) &&
				(!q || name.slice(packKey.length).toLowerCase().includes(q)),
		);
		return { names: matches.slice(0, MAX_RESULTS), total: matches.length };
	}, [pack, packKey, deferredQuery]);

	return (
		<div className="space-y-2">
			<div className="flex gap-1">
				{ICON_PACKS.map((p) => (
					<button
						key={p.key}
						type="button"
						onClick={() => setPackKey(p.key)}
						className={cn(
							"flex-1 rounded px-2 py-1 text-xs transition-colors",
							p.key === packKey
								? "bg-accent text-accent-foreground"
								: "text-muted-foreground hover:bg-accent/50",
						)}
					>
						{p.label}
					</button>
				))}
			</div>
			<Input
				value={query}
				onChange={(e) => setQuery(e.target.value)}
				placeholder="Search icons (e.g. rocket, database)"
				autoFocus
			/>
			<div className="h-56 overflow-y-auto rounded border p-1">
				{!pack ? (
					<p className="p-4 text-center text-xs text-muted-foreground">
						Loading icons…
					</p>
				) : names.length === 0 ? (
					<p className="p-4 text-center text-xs text-muted-foreground">
						No icons found
					</p>
				) : (
					<div className="grid grid-cols-8 gap-1">
						{names.map((name) => {
							const Icon = pack[name];
							return (
								<button
									key={name}
									type="button"
									title={name.slice(packKey.length)}
									onClick={() => onSelect(name)}
									className={cn(
										"flex aspect-square items-center justify-center rounded hover:bg-accent",
										name === selected && "bg-accent ring-1 ring-ring",
									)}
								>
									<Icon className="size-4" />
								</button>
							);
						})}
					</div>
				)}
			</div>
			{total > MAX_RESULTS && (
				<p className="text-xs text-muted-foreground">
					Showing {MAX_RESULTS} of {total}. Refine your search to see more.
				</p>
			)}
		</div>
	);
}
