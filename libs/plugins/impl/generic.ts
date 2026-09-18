import type {
	VerificationPlugin,
	IntentParams,
	VerificationResponse,
	PublishPayload,
	PluginSession,
} from "../types";

const portraitKeys = ["portrait", "enrolment_portrait_image"];

const convertBufferToBase64 = (value: unknown): string | null => {
	if (
		value !== null &&
		typeof value === "object" &&
		(value as Record<string, unknown>).type === "Buffer" &&
		Array.isArray((value as Record<string, unknown>).data)
	) {
		const bufferData = (value as { type: string; data: number[] }).data;
		const uint8Array = new Uint8Array(bufferData);
		const base64String = btoa(
			Array.from(uint8Array, (byte) => String.fromCharCode(byte)).join(""),
		);
		return `data:image/jpeg;base64,${base64String}`;
	}
	return null;
};

const normalizePortraits = (obj: Record<string, unknown>): void => {
	for (const key of Object.keys(obj)) {
		if (portraitKeys.includes(key)) {
			const value = obj[key];

			if (typeof value === "string" && value.startsWith("data:image/")) {
				continue;
			}

			const converted = convertBufferToBase64(value);
			if (converted) {
				obj[key] = converted;
			}
		} else if (
			obj[key] !== null &&
			typeof obj[key] === "object" &&
			!Array.isArray(obj[key])
		) {
			normalizePortraits(obj[key] as Record<string, unknown>);
		}
	}
};

const extractAttributes = (
	verificationResponse: VerificationResponse,
): Record<string, unknown> => {
	const credentialMatches =
		verificationResponse.data.dcqlSubmission.credential_matches;

	const extractedData: Record<string, unknown> = {};

	for (const [credentialId, match] of Object.entries(credentialMatches)) {
		const m = match as Record<string, unknown>;
		if (
			m.success &&
			Array.isArray(m.valid_credentials) &&
			m.valid_credentials.length > 0
		) {
			const credential = m.valid_credentials[0] as
				| Record<string, unknown>
				| undefined;
			if (credential?.claims) {
				const claims = credential.claims as Record<string, unknown>;
				if (claims.success && Array.isArray(claims.valid_claim_sets)) {
					claims.valid_claim_sets.forEach((claimSet: unknown) => {
						const cs = claimSet as Record<string, unknown>;
						if (cs.success) {
							extractedData[credentialId] = cs.output;
						}
					});
				}
			}
		}
	}

	normalizePortraits(extractedData as Record<string, unknown>);

	return extractedData;
};

export const genericPlugin: VerificationPlugin = {
	name: "generic",
	version: "1.0.0",
	description:
		"Default generic plugin - always present as fallback. Provides generic credential extraction and default behavior.",
	enabled: true,
	priority: 9999,

	resolveIntent: ({ requestType }: IntentParams): string => {
		return requestType;
	},

	validateRequest: (): { valid: boolean; errors?: string[] } => {
		return { valid: true };
	},

	getSessionData: (
		params: Record<string, unknown>,
	): Record<string, unknown> => {
		return { ...params };
	},

	extractAttributes: (
		response: VerificationResponse,
	): Record<string, unknown> => {
		return extractAttributes(response);
	},

	transformPayload: (
		payload: PublishPayload,
		session: PluginSession,
	): PublishPayload => {
		const sessionPluginData = session.pluginData || {};
		return {
			...payload,
			...sessionPluginData,
		};
	},
};

export default genericPlugin;
