import type {
	IntentParams,
	PluginSession,
	PublishPayload,
	VerificationPlugin,
} from "./types";

// import type { VerificationPlugin } from "./types";

const CHECKIN_NO_BOARDINGPASS_VC = "check-ins-no-boardingPassVc";
const CHECKIN_WITH_BOARDINGPASS_VC = "check-ins-with-boardingPassVc";

export const boardingPassPlugin: VerificationPlugin = {
	name: "boarding-pass",
	version: "1.0.0",
	description: "Airline boarding pass verification plugin",
	enabled: true,
	priority: 10,

	resolveIntent: ({ requestType, pluginParams }: IntentParams): string => {
		if (requestType === "check-ins") {
			return pluginParams.boardingPassString
				? CHECKIN_NO_BOARDINGPASS_VC
				: CHECKIN_WITH_BOARDINGPASS_VC;
		}
		return requestType;
	},

	validateRequest: (
		params: Record<string, unknown>,
	): { valid: boolean; errors?: string[] } => {
		const errors: string[] = [];
		if (
			params.boardingPassString &&
			typeof params.boardingPassString !== "string"
		) {
			errors.push("boardingPassString must be a string");
		}
		return { valid: errors.length === 0, errors };
	},

	getSessionData: (
		params: Record<string, unknown>,
	): Record<string, unknown> => {
		if (params.boardingPassString) {
			return {
				boardingPass: {
					barcode_string: params.boardingPassString,
				},
			};
		}
		return {};
	},

	transformPayload: (
		payload: PublishPayload,
		session: PluginSession,
	): PublishPayload => {
		const bpData = session.pluginData?.boardingPass;
		if (bpData) {
			return {
				...payload,
				boardingPass: { boardingPass: bpData },
			};
		}
		return payload;
	},

	extractAttributes: () => {
		return {};
	},
};

export default boardingPassPlugin;
