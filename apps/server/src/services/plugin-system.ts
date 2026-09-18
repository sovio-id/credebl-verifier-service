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

const genericExtractAttributes = (verificationResponse: any) => {
	const credentialMatches =
		verificationResponse.data?.dcqlSubmission?.credential_matches;

	const extractedData: Record<string, unknown> = {};

	for (const [credentialId, match] of Object.entries(credentialMatches || {})) {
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

export interface IntentParams {
	requestType: string;
	pluginParams: Record<string, unknown>;
}

export interface PluginSession {
	id: string;
	threadId: string;
	pluginData: Record<string, unknown>;
	[key: string]: unknown;
}

export interface VerificationPlugin {
	name: string;
	enabled: boolean;
	priority: number;
	resolveIntent?: (params: IntentParams) => string | undefined;
	getSessionData?: (params: Record<string, unknown>) => Record<string, unknown>;
	transformPayload?: (
		payload: Record<string, unknown>,
		session: PluginSession,
	) => Record<string, unknown>;
	extractAttributes?: (response: any) => Record<string, unknown>;
}

interface PluginConfig {
	name: string;
	enabled: boolean;
	priority: number;
}

class PluginRegistry {
	private plugins: VerificationPlugin[] = [];
	private loaded = false;

	private boardingPassPlugin: VerificationPlugin = {
		name: "boarding-pass",
		enabled: true,
		priority: 10,
		resolveIntent: ({ requestType, pluginParams }) => {
			if (requestType === "check-ins") {
				return pluginParams.boardingPassString
					? "check-ins-no-boardingPassVc"
					: "check-ins-with-boardingPassVc";
			}
			return requestType;
		},
		getSessionData: (params) => {
			if (params.boardingPassString) {
				return {
					boardingPass: {
						barcode_string: params.boardingPassString,
					},
				};
			}
			return {};
		},
		transformPayload: (payload, session) => {
			const bpData = (session.pluginData as Record<string, unknown>)
				?.boardingPass;
			if (bpData) {
				return {
					...payload,
					boardingPass: { boardingPass: bpData },
				};
			}
			return payload;
		},
	};

	private genericPlugin: VerificationPlugin = {
		name: "generic",
		enabled: true,
		priority: 9999,
		resolveIntent: ({ requestType }) => requestType,
		getSessionData: (params) => ({ ...params }),
		extractAttributes: genericExtractAttributes,
		transformPayload: (payload, session) => {
			const sessionPluginData = session.pluginData || {};
			return { ...payload, ...sessionPluginData };
		},
	};

	load(config: { plugins: PluginConfig[] }): void {
		this.plugins = [this.boardingPassPlugin, this.genericPlugin];
		this.plugins.sort((a, b) => a.priority - b.priority);
		this.loaded = true;
		console.log(
			`[Plugins] Loaded ${this.plugins.filter((p) => p.enabled).length} plugins: ${this.plugins
				.filter((p) => p.enabled)
				.map((p) => p.name)
				.join(", ")}`,
		);
	}

	resolveIntent(params: IntentParams): string {
		for (const plugin of this.plugins) {
			if (plugin.enabled && plugin.resolveIntent) {
				const result = plugin.resolveIntent(params);
				if (result) return result;
			}
		}
		return params.requestType;
	}

	getSessionData(params: Record<string, unknown>): Record<string, unknown> {
		let data: Record<string, unknown> = {};
		for (const plugin of this.plugins) {
			if (plugin.enabled && plugin.getSessionData) {
				const pluginData = plugin.getSessionData(params);
				data = { ...data, ...pluginData };
			}
		}
		return data;
	}

	transformPayload(
		payload: Record<string, unknown>,
		session: PluginSession,
	): Record<string, unknown> {
		let result = payload;
		for (const plugin of this.plugins) {
			if (plugin.enabled && plugin.transformPayload) {
				result = plugin.transformPayload(result, session) ?? result;
			}
		}
		return result;
	}

	extractAttributes(response: any): Record<string, unknown> {
		let attributes: Record<string, unknown> = {};
		for (const plugin of this.plugins) {
			if (plugin.enabled && plugin.extractAttributes) {
				const extracted = plugin.extractAttributes(response);
				if (extracted && Object.keys(extracted).length > 0) {
					attributes = { ...attributes, ...extracted };
				}
			}
		}
		return attributes;
	}

	isLoaded(): boolean {
		return this.loaded;
	}
}

export const pluginRegistry = new PluginRegistry();

const DEFAULT_CONFIG = { plugins: [] };

function loadPluginConfig() {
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
	return DEFAULT_CONFIG;
}

export function initPlugins(): void {
	const config = loadPluginConfig();
	pluginRegistry.load(config);
}
