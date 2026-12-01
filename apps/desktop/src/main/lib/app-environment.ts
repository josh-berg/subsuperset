import { chmodSync, existsSync, mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { SUBSUPERSET_DIR_NAME } from "shared/constants";

const SUBSUPERSET_HOME_DIR_ENV = "SUBSUPERSET_HOME_DIR";

export const SUBSUPERSET_HOME_DIR =
	process.env[SUBSUPERSET_HOME_DIR_ENV] ||
	join(homedir(), SUBSUPERSET_DIR_NAME);
process.env[SUBSUPERSET_HOME_DIR_ENV] = SUBSUPERSET_HOME_DIR;

export const SUBSUPERSET_HOME_DIR_MODE = 0o700;
export const SUBSUPERSET_SENSITIVE_FILE_MODE = 0o600;

export function ensureSubsupersetHomeDirExists(): void {
	if (!existsSync(SUBSUPERSET_HOME_DIR)) {
		mkdirSync(SUBSUPERSET_HOME_DIR, {
			recursive: true,
			mode: SUBSUPERSET_HOME_DIR_MODE,
		});
	}

	// Best-effort repair if the directory already existed with weak permissions.
	try {
		chmodSync(SUBSUPERSET_HOME_DIR, SUBSUPERSET_HOME_DIR_MODE);
	} catch (error) {
		console.warn(
			"[app-environment] Failed to chmod Subsuperset home dir (best-effort):",
			SUBSUPERSET_HOME_DIR,
			error,
		);
	}
}

// For lowdb - use our own path instead of app.getPath("userData")
export const APP_STATE_PATH = join(SUBSUPERSET_HOME_DIR, "app-state.json");

// Window geometry state (separate from UI state - main process only, sync I/O)
export const WINDOW_STATE_PATH = join(
	SUBSUPERSET_HOME_DIR,
	"window-state.json",
);
