import "dotenv/config";
import { appLogger } from "@verifier-server/logger";
import { credeblAuthService } from "./client-auth/credebl-auth";

/**
 * Test script for CREDEBL authentication
 */
async function testCredeblAuth() {
	appLogger.info("========================================");
	appLogger.info("Testing CREDEBL Authentication");
	appLogger.info("========================================");

	// Step 1: Check if configuration is valid
	appLogger.info("\n[Step 1] Checking configuration...");
	const isConfigured = credeblAuthService.isConfigured();
	appLogger.info(`Configuration status: ${isConfigured ? "OK" : "FAILED"}`);

	if (!isConfigured) {
		appLogger.error(
			"CREDEBL is not properly configured. Please check your environment variables.",
		);
		process.exit(1);
	}

	// Step 2: Test authentication
	appLogger.info("\n[Step 2] Testing authentication...");
	const authTestPassed = await credeblAuthService.testAuthentication();
	appLogger.info(
		`Authentication test: ${authTestPassed ? "PASSED" : "FAILED"}`,
	);

	if (!authTestPassed) {
		appLogger.error(
			"Authentication test failed. Please check your credentials.",
		);
		process.exit(1);
	}

	// Step 3: Validate and get token
	appLogger.info("\n[Step 3] Validating and getting token...");
	const result = await credeblAuthService.validateAndGetToken();

	if (result.isValid && result.token) {
		appLogger.info("Token validation: SUCCESS");
		appLogger.info(
			`Token (first 20 chars): ${result.token.substring(0, 20)}...`,
		);
		appLogger.info(`Token length: ${result.token.length} characters`);
	} else {
		appLogger.error("Token validation: FAILED");
		appLogger.error(`Error: ${result.error}`);
		process.exit(1);
	}

	// Step 4: Test cached token (should be instant)
	appLogger.info("\n[Step 4] Testing cached token...");
	const startTime = Date.now();
	await credeblAuthService.validateAndGetToken();
	const elapsed = Date.now() - startTime;
	appLogger.info(`Cached token retrieved in ${elapsed}ms`);
	appLogger.info(`Cache working: ${elapsed < 10 ? "YES" : "NO"}`);

	// Step 5: Test token refresh
	appLogger.info("\n[Step 5] Testing token refresh...");
	const refreshResult = await credeblAuthService.refreshToken();
	if (refreshResult.isValid) {
		appLogger.info("Token refresh: SUCCESS");
	} else {
		appLogger.error("Token refresh: FAILED");
		appLogger.error(`Error: ${refreshResult.error}`);
	}

	appLogger.info("\n========================================");
	appLogger.info("All tests completed successfully!");
	appLogger.info("========================================");
}

// Run the test
testCredeblAuth()
	.catch((error) => {
		appLogger.error("Test failed with error:", error);
		process.exit(1);
	})
	.finally(() => {
		process.exit(0);
	});
