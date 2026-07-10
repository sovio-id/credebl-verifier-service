import { appLogger } from "@verifier-server/logger";
import { credeblClient } from "../client/credebl";

interface TokenValidationResult {
	isValid: boolean;
	token?: string;
	error?: string;
}

/**
 * CREDEBL Authentication Service
 * Handles authentication, token validation, and caching for CREDEBL external API
 */
class CredeblAuthService {
	private cachedToken: string | null = null;
	private tokenExpiryTime: number | null = null;

	/**
	 * Get bearer token with validation and caching
	 * @param forceRefresh - Force token refresh even if cached token exists
	 * @returns Bearer token string
	 */
	async getBearerToken(forceRefresh = false): Promise<string> {
		try {
			appLogger.debug("[CredeblAuth] Getting bearer token", {
				hasCachedToken: !!this.cachedToken,
				isTokenValid: this.isTokenValid(),
				forceRefresh,
			});

			// Return cached token if still valid
			if (!forceRefresh && this.cachedToken && this.isTokenValid()) {
				appLogger.debug("[CredeblAuth] Using cached token");
				return this.cachedToken;
			}

			appLogger.info("[CredeblAuth] Fetching new bearer token", {
				forceRefresh,
			});

			// Request new token from API
			const tokenData = await credeblClient.requestToken();

			// Validate token data
			if (!tokenData.access_token || tokenData.access_token.trim() === "") {
				throw new Error("Empty or invalid access token received");
			}

			// Cache the token
			this.cachedToken = tokenData.access_token;

			// Set expiry time (default to 1 hour if not provided)
			const expiresIn = tokenData.expires_in || 3600;
			// Refresh 1 minute before actual expiry
			this.tokenExpiryTime = Date.now() + (expiresIn - 60) * 1000;

			appLogger.info("[CredeblAuth] Bearer token cached successfully", {
				tokenLength: this.cachedToken.length,
				expiresIn: tokenData.expires_in,
				expiresInUsed: expiresIn,
				expiresInSeconds: expiresIn,
				willExpireAt: new Date(this.tokenExpiryTime).toISOString(),
				currentTime: new Date().toISOString(),
				timeUntilExpiry:
					Math.floor((this.tokenExpiryTime - Date.now()) / 1000) + " seconds",
			});

			return this.cachedToken;
		} catch (error: any) {
			appLogger.error("[CredeblAuth] Failed to get bearer token", {
				error: error.message,
				stack: error.stack,
			});
			throw error;
		}
	}

	/**
	 * Validate and get bearer token
	 * @param forceRefresh - Force token refresh even if cached token exists
	 * @returns Token validation result
	 */
	async validateAndGetToken(
		forceRefresh = false,
	): Promise<TokenValidationResult> {
		try {
			appLogger.info("[CredeblAuth] Validating bearer token", {
				forceRefresh,
			});

			const token = await this.getBearerToken(forceRefresh);

			if (!token || token.trim() === "") {
				appLogger.error(
					"[CredeblAuth] Token validation failed - empty token received",
				);
				return {
					isValid: false,
					error: "Empty or invalid token received from CREDEBL",
				};
			}

			appLogger.info("[CredeblAuth] Token validation successful", {
				tokenLength: token.length,
				tokenPrefix: token.substring(0, 10) + "...",
			});

			return {
				isValid: true,
				token,
			};
		} catch (error: any) {
			appLogger.error("[CredeblAuth] Token validation failed", {
				error: error.message,
				stack: error.stack,
			});

			return {
				isValid: false,
				error:
					error.message || "Unknown error occurred during token validation",
			};
		}
	}

	/**
	 * Check if cached token is still valid
	 */
	private isTokenValid(): boolean {
		if (!this.tokenExpiryTime) {
			appLogger.debug("[CredeblAuth] No token expiry time set");
			return false;
		}
		const now = Date.now();
		const isValid = now < this.tokenExpiryTime;

		appLogger.debug("[CredeblAuth] Token validity check", {
			currentTime: new Date(now).toISOString(),
			expiryTime: new Date(this.tokenExpiryTime).toISOString(),
			isValid,
			timeRemaining:
				Math.floor((this.tokenExpiryTime - now) / 1000) + " seconds",
		});

		if (!isValid) {
			appLogger.debug("[CredeblAuth] Cached token has expired");
		}

		return isValid;
	}

	/**
	 * Clear cached token (useful for forcing refresh)
	 */
	clearTokenCache(): void {
		this.cachedToken = null;
		this.tokenExpiryTime = null;
		appLogger.debug("[CredeblAuth] Token cache cleared");
	}

	/**
	 * Check if authentication is configured correctly
	 * @returns true if all required environment variables are set
	 */
	isConfigured(): boolean {
		const isConfigured =
			!!process.env.CREDEBL_BASE_URL &&
			!!process.env.CREDEBL_CLIENT_ID &&
			!!process.env.CREDEBL_CLIENT_SECRET;

		if (!isConfigured) {
			appLogger.warn(
				"[CredeblAuth] CREDEBL authentication is not properly configured",
				{
					hasBaseURL: !!process.env.CREDEBL_BASE_URL,
					hasClientId: !!process.env.CREDEBL_CLIENT_ID,
					hasClientSecret: !!process.env.CREDEBL_CLIENT_SECRET,
				},
			);
		}

		return isConfigured;
	}

	/**
	 * Refresh the authentication token
	 * Useful when you want to explicitly refresh the cached token
	 */
	async refreshToken(): Promise<TokenValidationResult> {
		appLogger.info("[CredeblAuth] Explicitly refreshing token");
		this.clearTokenCache();
		return this.validateAndGetToken(true);
	}

	/**
	 * Test the authentication by attempting to get a token
	 * Useful for health checks and startup validation
	 */
	async testAuthentication(): Promise<boolean> {
		try {
			appLogger.info("[CredeblAuth] Testing CREDEBL authentication");

			if (!this.isConfigured()) {
				appLogger.error(
					"[CredeblAuth] Authentication test failed - not configured",
				);
				return false;
			}

			const result = await this.validateAndGetToken();

			if (result.isValid) {
				appLogger.info("[CredeblAuth] Authentication test passed");
				return true;
			}
			appLogger.error("[CredeblAuth] Authentication test failed", {
				error: result.error,
			});
			return false;
		} catch (error: any) {
			appLogger.error(
				"[CredeblAuth] Authentication test failed with exception",
				{
					error: error.message,
				},
			);
			return false;
		}
	}

	/**
	 * Get an authorized HTTP client with bearer token set
	 */
	async getAuthorizedClient() {
		const token = await this.getBearerToken();
		return credeblClient.getAuthorizedClient(token);
	}

	/**
	 * Get token expiry information
	 */
	getTokenInfo() {
		return {
			hasToken: !!this.cachedToken,
			isValid: this.isTokenValid(),
			expiryTime: this.tokenExpiryTime
				? new Date(this.tokenExpiryTime).toISOString()
				: null,
			remainingTime: this.tokenExpiryTime
				? Math.max(0, this.tokenExpiryTime - Date.now())
				: null,
		};
	}
}

// Export singleton instance
export const credeblAuthService = new CredeblAuthService();

// Export types
export type { TokenValidationResult };
