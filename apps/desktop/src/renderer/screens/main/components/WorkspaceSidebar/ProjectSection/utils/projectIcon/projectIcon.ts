import { useEffect, useState } from "react";
import type { IconType } from "react-icons";

export const PROJECT_ICON_PREFIX = "icon:";

export const ICON_PACKS = [
	{ key: "Lu", label: "Lucide", load: () => import("react-icons/lu") },
	{ key: "Tb", label: "Tabler", load: () => import("react-icons/tb") },
	{ key: "Fa", label: "Font Awesome", load: () => import("react-icons/fa6") },
	{ key: "Si", label: "Brands", load: () => import("react-icons/si") },
] as const;

export type IconPackKey = (typeof ICON_PACKS)[number]["key"];
export type IconPack = Record<string, IconType>;

const packCache = new Map<IconPackKey, Promise<IconPack>>();

export function parseProjectIcon(value: string | null | undefined) {
	if (!value?.startsWith(PROJECT_ICON_PREFIX)) return null;
	const name = value.slice(PROJECT_ICON_PREFIX.length);
	return name || null;
}

export function formatProjectIcon(name: string) {
	return `${PROJECT_ICON_PREFIX}${name}`;
}

export function getIconPackKey(name: string): IconPackKey | null {
	return ICON_PACKS.find((p) => name.startsWith(p.key))?.key ?? null;
}

export function loadIconPack(key: IconPackKey): Promise<IconPack> {
	let pack = packCache.get(key);
	if (!pack) {
		const entry = ICON_PACKS.find((p) => p.key === key);
		if (!entry) return Promise.resolve({});
		pack = entry.load().then((mod) => mod as unknown as IconPack);
		packCache.set(key, pack);
	}
	return pack;
}

export function useProjectIconComponent(name: string | null): IconType | null {
	const [Icon, setIcon] = useState<IconType | null>(null);

	useEffect(() => {
		setIcon(null);
		const key = name ? getIconPackKey(name) : null;
		if (!name || !key) return;
		let cancelled = false;
		loadIconPack(key).then((pack) => {
			const found = pack[name];
			if (!cancelled && found) setIcon(() => found);
		});
		return () => {
			cancelled = true;
		};
	}, [name]);

	return Icon;
}
