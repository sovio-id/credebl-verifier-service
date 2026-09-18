import type {
	VerificationPlugin,
	IntentParams,
	PublishPayload,
	PluginSession,
} from "@verifier-service/plugins";

export const baggageTrackerPlugin: VerificationPlugin = {
	name: "baggage-tracker",
	version: "1.0.0",
	description: "Baggage tracking verification plugin",
	enabled: true,
	priority: 20,

	resolveIntent: ({ requestType }: IntentParams): string => {
		if (requestType === "baggage-claim") {
			return "baggage-verification";
		}
		return requestType;
	},

	validateRequest: (
		params: Record<string, unknown>,
	): { valid: boolean; errors?: string[] } => {
		const errors: string[] = [];
		if (params.flightNumber && typeof params.flightNumber !== "string") {
			errors.push("flightNumber must be a string");
		}
		if (
			params.baggageTagNumber &&
			typeof params.baggageTagNumber !== "string"
		) {
			errors.push("baggageTagNumber must be a string");
		}
		return { valid: errors.length === 0, errors };
	},

	getSessionData: (
		params: Record<string, unknown>,
	): Record<string, unknown> => {
		return {
			baggage: {
				flightNumber: params.flightNumber,
				tagNumber: params.baggageTagNumber,
			},
		};
	},

	transformPayload: (
		payload: PublishPayload,
		session: PluginSession,
	): PublishPayload => {
		const baggageData = session.pluginData?.baggage;
		if (baggageData) {
			return {
				...payload,
				baggageTracking: { baggage: baggageData },
			};
		}
		return payload;
	},

	extractAttributes: () => {
		return {};
	},
};

export default baggageTrackerPlugin;
