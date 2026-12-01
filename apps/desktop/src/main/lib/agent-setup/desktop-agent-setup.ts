import {
	createClaudeSettingsJson,
	createClaudeWrapper,
} from "./agent-wrappers";
import {
	DESKTOP_AGENT_SETUP_BOOTSTRAP_ACTIONS,
	DESKTOP_AGENT_SETUP_TARGETS,
	type DesktopAgentSetupAction,
} from "./desktop-agent-capabilities";
import { createNotifyScript } from "./notify-hook";

const DESKTOP_AGENT_SETUP_RUNNERS: Record<DesktopAgentSetupAction, () => void> =
	{
		"notify-script": createNotifyScript,
		"claude-settings-json": createClaudeSettingsJson,
		"claude-wrapper": createClaudeWrapper,
	};

export function setupDesktopAgentCapabilities(): void {
	for (const action of DESKTOP_AGENT_SETUP_BOOTSTRAP_ACTIONS) {
		DESKTOP_AGENT_SETUP_RUNNERS[action]();
	}

	for (const target of DESKTOP_AGENT_SETUP_TARGETS) {
		for (const action of target.setupActions) {
			DESKTOP_AGENT_SETUP_RUNNERS[action]();
		}
	}
}
