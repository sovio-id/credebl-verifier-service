import { pluginRegistry } from "./registry";
import type { PluginConfigFile } from "./types";

const DEFAULT_CONFIG: PluginConfigFile = {
	plugins: [],
};

export function loadPluginConfig(): PluginConfigFile {
	const envPlugins = process.env.VERIFIER_PLUGINS;

	if (envPlugins) {
		const pluginNames = envPlugins
			.split(",")
			.map((p) => p.trim())
			.filter(Boolean);
		return {
			plugins: pluginNames.map((name, index) => ({
				name,
				enabled: true,
				priority: (index + 1) * 10,
			})),
		};
	}

	try {
		const configPath =
			process.env.VERIFIER_PLUGINS_CONFIG || "./libs/plugins/plugins.config";
		const config = require(configPath);
		return config.pluginsConfig || config.default || DEFAULT_CONFIG;
	} catch {
		return DEFAULT_CONFIG;
	}
}

export function initPlugins(): void {
	const config = loadPluginConfig();
	pluginRegistry.load(config);
}

export { pluginRegistry };
export type { VerificationPlugin, PluginConfigFile } from "./types";
