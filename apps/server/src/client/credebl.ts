import { appLogger } from "@verifier-server/logger";
import { createHttpClient } from "../services/http-client.service";

interface TokenData {
	access_token: string;
	token_type: string;
	expires_in?: number;
	refresh_expires_in?: number;
	scope?: string;
	sessionId?: string;
	"not-before-policy"?: number;
}

interface TokenResponse {
	statusCode: number;
	message: string;
	data: TokenData;
}

interface TokenRequestPayload {
	clientSecret: string;
}

interface CreatePresentationPayload {
	// Add any required fields for the presentation payload
	// Based on the curl example, it seems to accept an empty object
	[key: string]: any;
}

interface PresentationData {
	threadId: string;
	qrCode?: string;
	presentationUrl?: string;
	// Add other fields based on actual API response
	[key: string]: any;
}

interface PresentationResponse {
	statusCode: number;
	message: string;
	data: PresentationData;
}

/**
 * CREDEBL API Client
 * Generic client for making API calls to CREDEBL service
 */
class CredeblClient {
	private httpClient;
	private baseURL: string;
	private clientId: string;
	private clientSecret: string;

	constructor() {
		this.baseURL = process.env.CREDEBL_BASE_URL || "";
		this.clientId = process.env.CREDEBL_CLIENT_ID || "";
		this.clientSecret = process.env.CREDEBL_CLIENT_SECRET || "";

		if (!this.baseURL || !this.clientId || !this.clientSecret) {
			appLogger.error(
				"[CredeblClient] Missing required environment variables",
				{
					hasBaseURL: !!this.baseURL,
					hasClientId: !!this.clientId,
					hasClientSecret: !!this.clientSecret,
				},
			);
			throw new Error(
				"CREDEBL configuration is incomplete. Please check environment variables.",
			);
		}

		this.httpClient = createHttpClient(this.baseURL);
		appLogger.info("[CredeblClient] Initialized", {
			baseURL: this.baseURL,
			clientId: this.clientId,
		});
	}

	/**
	 * Request bearer token from CREDEBL API
	 * @returns Token response from the API
	 */
	async requestToken(): Promise<TokenData> {
		try {
			appLogger.info("[CredeblClient] Requesting bearer token", {
				clientId: this.clientId,
			});

			const payload: TokenRequestPayload = {
				clientSecret: this.clientSecret,
			};

			const response = await this.httpClient.post<TokenResponse>(
				`/v1/orgs/${this.clientId}/token`,
				payload,
				{
					headers: {
						accept: "application/json",
						"Content-Type": "application/json",
					},
				},
			);

			if (
				!response.data ||
				!response.data.data ||
				!response.data.data.access_token
			) {
				appLogger.error("[CredeblClient] Invalid token response", {
					data: response.data,
				});
				throw new Error("Invalid token response from CREDEBL API");
			}

			const tokenData = response.data.data;

			appLogger.info("[CredeblClient] Token request successful", {
				tokenType: tokenData.token_type,
				expiresIn: tokenData.expires_in,
			});

			return tokenData;
		} catch (error: any) {
			appLogger.error("[CredeblClient] Failed to request bearer token", {
				error: error.message,
				response: error.response?.data,
				status: error.response?.status,
			});
			throw new Error(
				`Failed to obtain CREDEBL bearer token: ${error.message}`,
			);
		}
	}

	/**
	 * Create a presentation (verification session) in CREDEBL
	 * @param token - Bearer token for authorization
	 * @param verifierId - Verifier ID
	 * @param payload - Optional payload for presentation creation
	 * @returns Presentation data including threadId
	 */
	async createPresentation(
		token: string,
		verifierId: string,
		ecosystemId: string,
		payload: any,
	): Promise<PresentationData> {
		try {
			appLogger.info("[CredeblClient] Creating presentation", {
				clientId: this.clientId,
				verifierId,
			});

			const response = await this.httpClient.post<PresentationResponse>(
				`/v1/orgs/${this.clientId}/oid4vp/intent-based-verification-presentation`,
				payload,
				{
					headers: {
						accept: "application/json",
						Authorization: `Bearer ${token}`,
						"Content-Type": "application/json",
					},
					params: {
						verifierId,
						ecosystemId
					},
				},
			);

			if (!response.data || !response.data.data) {
				appLogger.error("[CredeblClient] Invalid presentation response", {
					data: response.data,
				});
				throw new Error("Invalid presentation response from CREDEBL API");
			}

			const presentationData = response.data.data;

			appLogger.info("[CredeblClient] Presentation created successfully", {
				threadId: presentationData.threadId,
				hasQrCode: !!presentationData.qrCode,
			});

			return presentationData;
		} catch (error: any) {
			appLogger.error("[CredeblClient] Failed to create presentation", {
				error: error.message,
				response: error.response?.data,
				status: error.response?.status,
			});
			throw new Error(
				`Failed to create CREDEBL presentation: ${error.message}`,
			);
		}
	}

	/**
	 * Get presentation response from CREDEBL
	 * @param token - Bearer token for authorization
	 * @param verificationPresentationId - Presentation ID to fetch response for
	 * @returns Presentation response data
	 */
	async getPresentationResponse(
		token: string,
		verificationPresentationId: string,
	): Promise<any> {
		try {
			appLogger.info("[CredeblClient] Getting presentation response", {
				clientId: this.clientId,
				verificationPresentationId,
			});

			const response = await this.httpClient.get(
				`/v1/orgs/${this.clientId}/oid4vp/verifier-presentation-response`,
				{
					headers: {
						accept: "application/json",
						Authorization: `Bearer ${token}`,
					},
					params: {
						verificationPresentationId,
					},
				},
			);

			if (!response.data) {
				appLogger.error("[CredeblClient] Invalid presentation response", {
					data: response.data,
				});
				throw new Error("Invalid presentation response from CREDEBL API");
			}

			appLogger.info(
				"[CredeblClient] Presentation response fetched successfully",
				{
					verificationPresentationId,
				},
			);

			return response.data;
		} catch (error: any) {
			appLogger.error("[CredeblClient] Failed to get presentation response", {
				error: error.message,
				response: error.response?.data,
				status: error.response?.status,
			});
			throw new Error(
				`Failed to get CREDEBL presentation response: ${error.message}`,
			);
		}
	}

	/**
	 * Get the HTTP client instance for making authenticated requests
	 * @param token - Bearer token for authorization
	 */
	getAuthorizedClient(token: string) {
		this.httpClient.setHeader("Authorization", `Bearer ${token}`);
		return this.httpClient;
	}

	/**
	 * Get base configuration
	 */
	getConfig() {
		return {
			baseURL: this.baseURL,
			clientId: this.clientId,
		};
	}
}

// Export singleton instance
export const credeblClient = new CredeblClient();

// Export types
export type {
	TokenData,
	TokenResponse,
	PresentationData,
	CreatePresentationPayload,
};
