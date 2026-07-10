// import { natsClient } from "./nats-client.service";

import { appLogger } from "@verifier-server/logger";
import { verificationSessionRepository } from "../db/repositories/verification-session.repository";
import { subscribe } from "./nats";

class NatsSubscriberService {
	// private isInitialized = false;
	// private activeSubscriptions = new Set<string>();
	// private ackCounter = 0;

	// /**
	//  * Initialize NATS subscribers
	//  */
	// async initialize(): Promise<void> {
	// 	if (this.isInitialized) {
	// 		appLogger.warn("[NatsSubscriber] Already initialized, skipping");
	// 		return;
	// 	}
	// 	try {
	// 		appLogger.info("[NatsSubscriber] Initializing subscribers");

	// 		// Subscribe to acknowledgment subject from the other app
	// 		const subject = "verification.ack";
	// 		if (this.activeSubscriptions.has(subject)) {
	// 			appLogger.warn(`[NatsSubscriber] Subscription already exists for ${subject}`);
	// 		} else {
	// 			await natsClient.subscribe(subject, this.handleAcknowledgment.bind(this));
	// 			this.activeSubscriptions.add(subject);
	// 		}

	// 		this.isInitialized = true;
	// 		appLogger.info("[NatsSubscriber] All subscribers initialized successfully");
	// 	} catch (error) {
	// 		appLogger.error("[NatsSubscriber] Failed to initialize", {
	// 			error: error instanceof Error ? error.message : "Unknown error",
	// 		});
	// 		throw error;
	// 	}
	// }

	/**
	 * Initialize NATS subscribers
	 */
	async initialize(): Promise<void> {
		try {
			appLogger.info("[NatsSubscriber] Initializing subscribers");

			// Subscribe to acknowledgment subject from the other app
			const subject_ack = process.env.STREAM_ACK_DATA ?? "verification.ack";
			await subscribe(subject_ack, this.handleAcknowledgment.bind(this));

			const subject_purged =
				process.env.STREAM_DATA_PURGED ?? "presentation.purged";
			await subscribe(subject_purged, this.handlePurgedData.bind(this));

			appLogger.info(
				"[NatsSubscriber] All subscribers initialized successfully",
			);
		} catch (error) {
			appLogger.error("[NatsSubscriber] Failed to initialize", {
				error: error instanceof Error ? error.message : "Unknown error",
			});
			throw error;
		}
	}

	/**
	 * Handle acknowledgment messages from the other app
	 */
	private async handleAcknowledgment(data: any): Promise<void> {
		try {
			// this.ackCounter++;
			console.log("=".repeat(50));
			// console.log(`📨 [ACK HANDLER #${this.ackCounter}] handleAcknowledgment called`);
			appLogger.info("[NatsSubscriber] Received acknowledgment", {
				data,
			});
			const threadId = data.data.threadId;
			const ackReceived = data.data.ackReceived;
			if (!threadId) {
				appLogger.error("[NatsSubscriber] threadId not found");
				return;
			}
			const session =
				await verificationSessionRepository.getByThreadId(threadId);
			if (!session) {
				appLogger.error("[NatsSubscriber] Session not found", {
					threadId,
				});
				return;
			}
			// Update the session with acknowledgment details
			await verificationSessionRepository.update(session.id, {
				isAckReceived: ackReceived || true,
				ackTime: new Date(),
			});
			appLogger.info(
				"[NatsSubscriber] isAckReceived state updated successfully",
			);
			// console.log(`✅ [ACK HANDLER #${this.ackCounter}] Processing completed successfully`);
			console.log("=".repeat(50));
		} catch (error) {
			appLogger.error("[NatsSubscriber] Error handling acknowledgment", {
				error: error instanceof Error ? error.message : "Unknown error",
				stack: error instanceof Error ? error.stack : undefined,
			});
		}
	}

	/**
	 * Handle purged messages from the other app
	 */
	private async handlePurgedData(data: any): Promise<void> {
		try {
			console.log("=".repeat(50));

			appLogger.info("[NatsSubscriber] Received purged data acknowledgment", {
				data,
			});
			const threadId = data.data.threadId;
			if (!threadId) {
				appLogger.error("[NatsSubscriber] threadId not found");
				return;
			}
			const session =
				await verificationSessionRepository.getByThreadId(threadId);
			if (!session) {
				appLogger.error("[NatsSubscriber] Session not found", {
					threadId,
				});
				return;
			}
			// Update the session with acknowledgment details
			await verificationSessionRepository.update(session.id, {
				isDeleted: true,
				deletedAt: new Date(),
			});
			appLogger.info("[NatsSubscriber] isDeleted state updated successfully");
			// console.log(`✅ [ACK HANDLER #${this.ackCounter}] Processing completed successfully`);
			console.log("=".repeat(50));
		} catch (error) {
			appLogger.error(
				"[NatsSubscriber] Error handling purged data acknowledgment",
				{
					error: error instanceof Error ? error.message : "Unknown error",
					stack: error instanceof Error ? error.stack : undefined,
				},
			);
		}
	}
}

export const natsSubscriberService = new NatsSubscriberService();
