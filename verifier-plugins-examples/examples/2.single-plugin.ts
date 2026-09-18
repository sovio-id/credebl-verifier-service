import type { PluginConfigFile } from "@verifier-service/plugins/types";

export const singleBoardingPassPluginConfig: PluginConfigFile = {
	plugins: [
		{
			name: "boarding-pass",
			enabled: true,
			priority: 10,
			config: {
				intentMapping: {
					withBoardingPass: "check-ins-no-boardingPassVc",
					withoutBoardingPass: "check-ins-with-boardingPassVc",
				},
			},
		},
	],
};

export default singleBoardingPassPluginConfig;
