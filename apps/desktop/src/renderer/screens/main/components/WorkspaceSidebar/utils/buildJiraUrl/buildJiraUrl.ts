/**
 * Builds the link for a Jira key from the user's URL template, replacing
 * every `{key}` with the URL-encoded key. Returns null when there is nothing
 * to link to (no template, no key, or a non-http(s) result).
 */
export function buildJiraUrl(
	template: string | null | undefined,
	key: string | null | undefined,
): string | null {
	const trimmedTemplate = template?.trim();
	const trimmedKey = key?.trim();
	if (!trimmedTemplate || !trimmedKey) return null;
	const url = trimmedTemplate
		.split("{key}")
		.join(encodeURIComponent(trimmedKey));
	return /^https?:\/\//i.test(url) ? url : null;
}
