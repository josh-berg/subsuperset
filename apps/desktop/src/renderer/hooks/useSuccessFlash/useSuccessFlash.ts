import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Tracks a short-lived "success" state for inline action feedback
 * (e.g. a button showing a green check after a push succeeds).
 *
 * Call `flash()` on success; `isSuccess` is true for `duration` ms.
 */
export function useSuccessFlash(duration = 1500) {
	const [isSuccess, setIsSuccess] = useState(false);
	const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

	const flash = useCallback(() => {
		if (timeoutRef.current) clearTimeout(timeoutRef.current);
		setIsSuccess(true);
		timeoutRef.current = setTimeout(() => setIsSuccess(false), duration);
	}, [duration]);

	useEffect(
		() => () => {
			if (timeoutRef.current) clearTimeout(timeoutRef.current);
		},
		[],
	);

	return { isSuccess, flash };
}
