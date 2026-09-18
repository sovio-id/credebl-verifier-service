/**
 * Plugin Types for Verifier Service
 * Copy this file to your plugin project to use the VerificationPlugin interface
 */

export interface IntentParams {
	requestType: string;
	pluginParams: Record<string, unknown>;
	[key: string]: unknown;
}

export interface PluginSession {
	id: string;
	threadId: string;
	pluginData: Record<string, unknown>;
	[key: string]: unknown;
}

export interface PublishPayload {
	metadata: { sessionId: string };
	[key: string]: unknown;
}

export interface VerificationResponse {
	data: {
		dcqlSubmission: {
			credential_matches: Record<string, unknown>;
		};
	};
}

export interface ValidationResult {
	valid: boolean;
	errors?: string[];
}

export interface PluginConfig {
	name: string;
	enabled: boolean;
	priority: number;
	config?: Record<string, unknown>;
}

export interface PluginConfigFile {
	plugins: PluginConfig[];
}

export interface VerificationPlugin {
	name: string;
	version?: string;
	description?: string;
	enabled: boolean;
	priority: number;
	config?: Record<string, unknown>;
	resolveIntent?: (params: IntentParams) => string | undefined;
	validateRequest?: (params: Record<string, unknown>) => ValidationResult;
	getSessionData?: (params: Record<string, unknown>) => Record<string, unknown>;
	transformPayload?: (
		payload: PublishPayload,
		session: PluginSession,
	) => PublishPayload | undefined;
	extractAttributes?: (
		response: VerificationResponse,
	) => Record<string, unknown>;
}
