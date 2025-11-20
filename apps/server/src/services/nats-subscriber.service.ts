import { natsClient } from "./nats-client.service";
import { verificationSessionRepository } from "../db/repositories/verification-session.repository";
import { appLogger } from "@verifier-server/logger";

class NatsSubscriberService {
	private isInitialized = false;
	private activeSubscriptions = new Set<string>();

	/**
	 * Initialize NATS subscribers
	 */
	async initialize(): Promise<void> {
		if (this.isInitialized) {
			appLogger.warn("[NatsSubscriber] Already initialized, skipping");
			return;
		}
		try {
			appLogger.info("[NatsSubscriber] Initializing subscribers");

			// Subscribe to acknowledgment subject from the other app
			const subject = "verification.ack";
			if (this.activeSubscriptions.has(subject)) {
				appLogger.warn(`[NatsSubscriber] Subscription already exists for ${subject}`);
			} else {
				await natsClient.subscribe(subject, this.handleAcknowledgment.bind(this));
				this.activeSubscriptions.add(subject);
			}

			this.isInitialized = true;
			appLogger.info("[NatsSubscriber] All subscribers initialized successfully");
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
	private async handleAcknowledgment(natsSubscriber: any): Promise<void> {
		try {
			appLogger.info("[NatsSubscriber] Received acknowledgment", {
				natsSubscriber,
			});
			const threadId = natsSubscriber.data.threadId;
			const ackReceived = natsSubscriber.data.ackReceived;
			if (!threadId) {
				appLogger.error("[NatsSubscriber] threadId not found")
				return;
			}
			const session = await verificationSessionRepository.getByThreadId(threadId);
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
			appLogger.info("[NatsSubscriber] isAckReceived state updated successfully")
		} catch (error) {
			appLogger.error("[NatsSubscriber] Error handling acknowledgment", {
				error: error instanceof Error ? error.message : "Unknown error",
				stack: error instanceof Error ? error.stack : undefined,
			});
		}
	}
}

export const natsSubscriberService = new NatsSubscriberService();
