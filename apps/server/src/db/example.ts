/**
 * Example usage of the database repositories
 * This file demonstrates how to use the Prisma-based repository pattern
 */

import {
	verificationSessionRepository,
	verificationPurposeRepository,
	SessionState,
	VerificationIntent,
	connectDatabase,
	disconnectDatabase,
} from "./index";

async function exampleUsage() {
	// Connect to database
	await connectDatabase();

	try {
		console.log("=== Verification Session Examples ===\n");

		// 1. Create a new session
		const newSession = await verificationSessionRepository.create({
			threadId: "thread-abc-123",
			state: SessionState.PENDING,
		});
		console.log("Created session:", newSession);

		// 2. Get session by ID
		const session = await verificationSessionRepository.getById(newSession.id);
		console.log("\nFetched session:", session);

		// 3. Update session state
		const updatedSession = await verificationSessionRepository.updateState(
			newSession.id,
			SessionState.IN_PROGRESS,
		);
		console.log("\nUpdated session state:", updatedSession);

		// 4. Acknowledge session
		const acknowledgedSession = await verificationSessionRepository.acknowledge(newSession.id);
		console.log("\nAcknowledged session:", acknowledgedSession);

		// 5. Get all pending sessions
		const pendingSessions = await verificationSessionRepository.getAll({
			state: SessionState.PENDING,
			isDeleted: false,
		});
		console.log("\nPending sessions count:", pendingSessions.length);

		// 6. Get sessions by threadId
		const threadSessions = await verificationSessionRepository.getByThreadId("thread-abc-123");
		console.log("\nSessions for thread:", threadSessions.length);

		// 7. Get paginated results
		const paginatedResult = await verificationSessionRepository.getPaginated(1, 10, {
			isDeleted: false,
		});
		console.log("\nPaginated results:", {
			total: paginatedResult.total,
			page: paginatedResult.page,
			totalPages: paginatedResult.totalPages,
		});

		console.log("\n=== Verification Purpose Examples ===\n");

		// 1. Create a new purpose with proof
		const newPurpose = await verificationPurposeRepository.createWithProof(
			VerificationIntent.AGE_VERIFICATION,
			{
				age: 21,
				verified: true,
				verifiedAt: new Date().toISOString(),
			},
		);
		console.log("Created purpose:", newPurpose);

		// 2. Get purpose by ID
		const purpose = await verificationPurposeRepository.getById(newPurpose.id);
		console.log("\nFetched purpose:", purpose);

		// 3. Parse proof JSON
		if (purpose) {
			const proofData = verificationPurposeRepository.parseProof(purpose);
			console.log("\nParsed proof data:", proofData);
		}

		// 4. Get purposes by intent
		const agePurposes = await verificationPurposeRepository.getByIntent(
			VerificationIntent.AGE_VERIFICATION,
		);
		console.log("\nAge verification purposes count:", agePurposes.length);

		// 5. Update proof
		const updatedPurpose = await verificationPurposeRepository.updateProof(newPurpose.id, {
			age: 25,
			verified: true,
			verifiedAt: new Date().toISOString(),
			updatedReason: "Age updated after reverification",
		});
		console.log("\nUpdated purpose:", updatedPurpose);

		console.log("\n=== Cleanup ===\n");

		// Soft delete session (can be recovered)
		const softDeleted = await verificationSessionRepository.softDelete(newSession.id);
		console.log("Soft deleted session:", softDeleted.isDeleted);

		// Hard delete purpose (permanent)
		await verificationPurposeRepository.delete(newPurpose.id);
		console.log("Hard deleted purpose");

		// Verify deletion
		const sessionExists = await verificationSessionRepository.exists(newSession.id);
		const purposeExists = await verificationPurposeRepository.exists(newPurpose.id);
		console.log("\nSession still exists:", sessionExists);
		console.log("Purpose still exists:", purposeExists);
	} catch (error) {
		console.error("Error during example execution:", error);
	} finally {
		// Disconnect from database
		await disconnectDatabase();
		console.log("\nDatabase disconnected");
	}
}

// Run the example if this file is executed directly
if (import.meta.main) {
	exampleUsage();
}

export { exampleUsage };
