import type { PluginConfigFile } from "@verifier-service/plugins/types";

export const externalPluginsConfig: PluginConfigFile = {
	plugins: [
		{
			name: "@myorg/private-boarding-pass",
			enabled: true,
			priority: 10,
			config: {
				customLogic: true,
			},
		},
		{
			name: "@myorg/private-baggage-tracker",
			enabled: true,
			priority: 20,
			config: {},
		},
	],
};

export default externalPluginsConfig;
