import type {
	VerificationPlugin,
	IntentParams,
	PublishPayload,
	PluginSession,
} from "@verifier-service/plugins";

export const accountOpeningPlugin: VerificationPlugin = {
	name: "account-opening",
	version: "1.0.0",
	description: "Banking account opening verification plugin",
	enabled: true,
	priority: 15,

	resolveIntent: ({ requestType }: IntentParams): string => {
		if (requestType === "account-verification") {
			return "identity-kyc-verification";
		}
		return requestType;
	},

	validateRequest: (
		params: Record<string, unknown>,
	): { valid: boolean; errors?: string[] } => {
		const errors: string[] = [];
		if (params.accountType && typeof params.accountType !== "string") {
			errors.push("accountType must be a string");
		}
		return { valid: errors.length === 0, errors };
	},

	getSessionData: (
		params: Record<string, unknown>,
	): Record<string, unknown> => {
		return {
			accountOpening: {
				accountType: params.accountType,
				branchCode: params.branchCode,
			},
		};
	},

	transformPayload: (
		payload: PublishPayload,
		session: PluginSession,
	): PublishPayload => {
		const accountData = session.pluginData?.accountOpening;
		if (accountData) {
			return {
				...payload,
				accountInfo: accountData,
			};
		}
		return payload;
	},

	extractAttributes: () => {
		return {};
	},
};

export default accountOpeningPlugin;
