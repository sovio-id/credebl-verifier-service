import type { PluginConfigFile } from "@verifier-service/plugins/types";

export const multiplePluginsConfig: PluginConfigFile = {
	plugins: [
		{
			name: "boarding-pass",
			enabled: true,
			priority: 10,
			config: {},
		},
		{
			name: "baggage-tracker",
			enabled: true,
			priority: 20,
			config: {
				flightNumberField: "flightNumber",
			},
		},
	],
};

export default multiplePluginsConfig;
