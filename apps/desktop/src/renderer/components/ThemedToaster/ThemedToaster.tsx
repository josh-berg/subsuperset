import { Toaster } from "@subsuperset/ui/sonner";
import { useTheme } from "renderer/stores/theme/store";

export function ThemedToaster() {
	const theme = useTheme();
	return <Toaster expand closeButton theme={theme?.type ?? "dark"} />;
}
