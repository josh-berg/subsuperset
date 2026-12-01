import { execFile } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { promisify } from "node:util";
import {
	SUBSUPERSET_HOME_DIR,
	SUBSUPERSET_SENSITIVE_FILE_MODE,
} from "../app-environment";

const execFileAsync = promisify(execFile);

const USAGE_URL = "https://api.anthropic.com/api/oauth/usage";
const KEYCHAIN_SERVICE = "Claude Code-credentials";
const CREDENTIALS_PATH = join(homedir(), ".claude", ".credentials.json");
const CACHE_PATH = join(SUBSUPERSET_HOME_DIR, "claude-usage-cache.json");

// 3-5 minutes keeps us under the strict per-token rate limit.
const CACHE_TTL_MS = 240_000;
const REQUEST_TIMEOUT_MS = 10_000;

export interface ClaudeSpend {
	enabled: boolean;
	/** Amount spent, in minor units (e.g. cents when exponent is 2). */
	usedMinor: number;
	/** Spend limit in minor units; 0 when no limit is reported. */
	limitMinor: number;
	currency: string;
	exponent: number;
}

export type ClaudeUsageError =
	| "no_credentials"
	| "unauthorized"
	| "rate_limited"
	| "network";

export interface ClaudeUsageSnapshot {
	spend: ClaudeSpend | null;
	/** When `spend` was fetched from Anthropic (ms epoch), 0 if never. */
	fetchedAt: number;
	/** True when `spend` is cached data served after a failed refresh. */
	stale: boolean;
	error: ClaudeUsageError | null;
}

interface CacheFile {
	fetchedAt: number;
	spend: ClaudeSpend;
}

let memoryCache: CacheFile | null = null;
// Don't hit the API again until this time after a 429.
let backoffUntil = 0;

function extractAccessToken(raw: string): string | null {
	try {
		const parsed = JSON.parse(raw) as {
			claudeAiOauth?: { accessToken?: unknown };
		};
		const token = parsed.claudeAiOauth?.accessToken;
		return typeof token === "string" && token.length > 0 ? token : null;
	} catch {
		return null;
	}
}

async function readAccessToken(): Promise<string | null> {
	if (process.platform === "darwin") {
		try {
			const { stdout } = await execFileAsync("security", [
				"find-generic-password",
				"-s",
				KEYCHAIN_SERVICE,
				"-w",
			]);
			const token = extractAccessToken(stdout.trim());
			if (token) return token;
		} catch {
			// Fall through to the credentials file.
		}
	}
	try {
		return extractAccessToken(await readFile(CREDENTIALS_PATH, "utf8"));
	} catch {
		return null;
	}
}

function toMinor(value: unknown): number {
	const v = (value ?? {}) as { amount_minor?: unknown };
	// Protobuf serialization omits zero values.
	return typeof v.amount_minor === "number" ? v.amount_minor : 0;
}

function parseSpend(body: unknown): ClaudeSpend {
	const spend =
		((body ?? {}) as { spend?: Record<string, unknown> }).spend ?? {};
	const used = (spend.used ?? {}) as { currency?: unknown; exponent?: unknown };
	const limit = (spend.limit ?? {}) as {
		currency?: unknown;
		exponent?: unknown;
	};
	const currency = used.currency ?? limit.currency;
	const exponent = used.exponent ?? limit.exponent;
	return {
		enabled: spend.enabled === true,
		usedMinor: toMinor(spend.used),
		limitMinor: toMinor(spend.limit),
		currency: typeof currency === "string" ? currency : "USD",
		exponent: typeof exponent === "number" ? exponent : 2,
	};
}

async function readDiskCache(): Promise<CacheFile | null> {
	try {
		const parsed = JSON.parse(await readFile(CACHE_PATH, "utf8")) as CacheFile;
		if (typeof parsed.fetchedAt === "number" && parsed.spend) return parsed;
	} catch {
		// Missing or corrupt cache.
	}
	return null;
}

async function writeDiskCache(cache: CacheFile): Promise<void> {
	try {
		await mkdir(dirname(CACHE_PATH), { recursive: true });
		await writeFile(CACHE_PATH, JSON.stringify(cache), {
			mode: SUBSUPERSET_SENSITIVE_FILE_MODE,
		});
	} catch (err) {
		console.warn("[claude-usage] failed to write cache:", err);
	}
}

function fromCache(
	cache: CacheFile | null,
	error: ClaudeUsageError | null,
): ClaudeUsageSnapshot {
	return {
		spend: cache?.spend ?? null,
		fetchedAt: cache?.fetchedAt ?? 0,
		stale: error !== null && cache !== null,
		error,
	};
}

export async function collectClaudeUsage(
	force = false,
): Promise<ClaudeUsageSnapshot> {
	const now = Date.now();
	const cache = memoryCache ?? (await readDiskCache());
	memoryCache = cache;

	if (cache && !force && now - cache.fetchedAt < CACHE_TTL_MS) {
		return fromCache(cache, null);
	}

	// Never retry immediately after a 429, even when forced.
	if (now < backoffUntil) {
		return fromCache(cache, "rate_limited");
	}

	const token = await readAccessToken();
	if (!token) return fromCache(cache, "no_credentials");

	let response: Response;
	try {
		response = await fetch(USAGE_URL, {
			headers: {
				Authorization: `Bearer ${token}`,
				"anthropic-beta": "oauth-2025-04-20",
				"User-Agent": "claude-code/2.1.5",
			},
			signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
		});
	} catch (err) {
		console.warn("[claude-usage] request failed:", err);
		return fromCache(cache, "network");
	}

	if (response.status === 429) {
		// Can also mean the ~60m OAuth token expired; a `claude` session refreshes it.
		const retryAfterMs = Number(response.headers.get("retry-after")) * 1000;
		backoffUntil =
			now +
			(Number.isFinite(retryAfterMs) && retryAfterMs > 0
				? retryAfterMs
				: CACHE_TTL_MS);
		return fromCache(cache, "rate_limited");
	}
	if (response.status === 401 || response.status === 403) {
		return fromCache(cache, "unauthorized");
	}
	if (!response.ok) {
		console.warn("[claude-usage] unexpected status:", response.status);
		return fromCache(cache, "network");
	}

	let spend: ClaudeSpend;
	try {
		spend = parseSpend(await response.json());
	} catch (err) {
		console.warn("[claude-usage] invalid response body:", err);
		return fromCache(cache, "network");
	}

	const fresh: CacheFile = { fetchedAt: now, spend };
	memoryCache = fresh;
	await writeDiskCache(fresh);
	return fromCache(fresh, null);
}
