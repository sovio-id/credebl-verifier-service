// import { connect, StringCodec, type JetStreamClient, type JetStreamPublishOptions, AckPolicy } from "nats";
// import type { NatsConnection } from "nats";
// import { appLogger } from "@verifier-server/logger";

// class NatsClientService {
// 	private connection: NatsConnection | null = null;
// 	private jetstream: JetStreamClient | null = null;
// 	private isConnecting = false;
// 	private readonly codec = StringCodec();
// 	private subscriptions = new Map<string, boolean>();

// 	private get servers() {
// 		return process.env.NATS_SERVERS?.split(",") || ["localhost:4223"];
// 	}

// 	async connect(): Promise<void> {
// 		if (this.connection) {
// 			appLogger.debug("[NATS] Already connected");
// 			return;
// 		}

// 		if (this.isConnecting) {
// 			appLogger.debug("[NATS] Connection in progress");
// 			return;
// 		}

// 		try {
// 			this.isConnecting = true;
// 			appLogger.info("[NATS] Connecting to NATS servers", { servers: this.servers });

// 			this.connection = await connect({
// 				servers: this.servers,
// 				reconnect: true,
// 				maxReconnectAttempts: -1,
// 				reconnectTimeWait: 1000,
// 			});

// 			appLogger.info("[NATS] Connected successfully", {
// 				servers: this.connection.getServer(),
// 			});

// 			// Initialize JetStream
// 			this.jetstream = this.connection.jetstream();
// 			appLogger.info("[NATS] JetStream client initialized");

// 			this.setupConnectionHandlers();
// 		} catch (error) {
// 			appLogger.error("[NATS] Connection failed", {
// 				error: error instanceof Error ? error.message : "Unknown error",
// 				stack: error instanceof Error ? error.stack : undefined,
// 			});
// 			this.connection = null;
// 			throw error;
// 		} finally {
// 			this.isConnecting = false;
// 		}
// 	}

// 	private setupConnectionHandlers(): void {
// 		if (!this.connection) return;

// 		(async () => {
// 			if (!this.connection) return;

// 			for await (const status of this.connection.status()) {
// 				appLogger.info(`[NATS] Status update: ${status.type}`, {
// 					type: status.type,
// 					data: status.data,
// 				});

// 				if (status.type === "disconnect" || status.type === "error") {
// 					appLogger.warn("[NATS] Connection issue detected", {
// 						type: status.type,
// 						data: status.data,
// 					});
// 				}
// 			}
// 		})();
// 	}

// 	async publish(subject: string, data: any): Promise<void> {
// 		if (!this.connection) {
// 			await this.connect();
// 		}

// 		if (!this.connection) {
// 			throw new Error("NATS connection not established");
// 		}

// 		try {
// 			const payload = JSON.stringify(data);
// 			this.connection.publish(subject, this.codec.encode(payload));

// 			appLogger.info("[NATS] Message published", {
// 				subject,
// 				dataSize: payload.length,
// 			});
// 		} catch (error) {
// 			appLogger.error("[NATS] Publish failed", {
// 				subject,
// 				error: error instanceof Error ? error.message : "Unknown error",
// 			});
// 			throw error;
// 		}
// 	}

// 	async request(subject: string, data: any, timeout: number = 15000): Promise<any> {
// 		if (!this.connection) {
// 			await this.connect();
// 		}

// 		if (!this.connection) {
// 			throw new Error("NATS connection not established");
// 		}

// 		try {
// 			const payload = JSON.stringify(data);
// 			appLogger.info("[NATS] Sending request", {
// 				subject,
// 				dataSize: payload.length,
// 				timeout,
// 			});

// 			const response = await this.connection.request(
// 				subject,
// 				this.codec.encode(payload),
// 				{ timeout }
// 			);

// 			// Decode the raw response first
// 			const rawResponse = this.codec.decode(response.data);

// 			appLogger.info("[NATS] Raw response received", {
// 				subject,
// 				rawResponse,
// 				responseSize: response.data.length,
// 			});

// 			// Try to parse as JSON
// 			let responseData;
// 			try {
// 				responseData = JSON.parse(rawResponse);
// 			} catch (parseError) {
// 				appLogger.warn("[NATS] Response is not valid JSON, returning raw string", {
// 					rawResponse,
// 				});
// 				responseData = rawResponse;
// 			}

// 			appLogger.info("[NATS] Response parsed", {
// 				subject,
// 				responseData,
// 			});

// 			return responseData;
// 		} catch (error) {
// 			appLogger.error("[NATS] Request failed", {
// 				subject,
// 				error: error instanceof Error ? error.message : "Unknown error",
// 			});
// 			throw error;
// 		}
// 	}

// 	async subscribe(subject: string, handler: (data: any) => void | Promise<void>): Promise<void> {
// 		if (!this.connection) {
// 			await this.connect();
// 		}

// 		if (!this.connection) {
// 			throw new Error("NATS connection not established");
// 		}

// 		// Check if subscription already exists
// 		if (this.subscriptions.has(subject)) {
// 			appLogger.warn("[NATS] Subscription already exists for subject, skipping", {
// 				subject,
// 			});
// 			return;
// 		}

// 		try {
// 			appLogger.info("[NATS] Setting up subscription", {
// 				subject,
// 			});

// 			const subscription = this.connection.subscribe(subject);
// 			this.subscriptions.set(subject, true);

// 			(async () => {
// 				for await (const msg of subscription) {
// 					try {
// 						const rawData = this.codec.decode(msg.data);
// 						const data = JSON.parse(rawData);
// 						await handler(data);
// 					} catch (error) {
// 						appLogger.error("[NATS] Error processing subscribed message", {
// 							subject,
// 							error: error instanceof Error ? error.message : "Unknown error",
// 						});
// 					}
// 				}
// 				// Clean up subscription tracking when it ends
// 				this.subscriptions.delete(subject);
// 			})();

// 			appLogger.info("[NATS] Subscription active", {
// 				subject,
// 			});
// 		} catch (error) {
// 			this.subscriptions.delete(subject);
// 			appLogger.error("[NATS] Failed to set up subscription", {
// 				subject,
// 				error: error instanceof Error ? error.message : "Unknown error",
// 			});
// 			throw error;
// 		}
// 	}

// 	/**
// 	 * Publish to JetStream with guaranteed delivery
// 	 * Returns acknowledgment from JetStream with stream name and sequence number
// 	 */
// 	async publishToJetStream(subject: string, data: any, options?: JetStreamPublishOptions): Promise<{ stream: string; seq: number }> {
// 		if (!this.connection) {
// 			await this.connect();
// 		}

// 		if (!this.jetstream) {
// 			throw new Error("JetStream not initialized");
// 		}

// 		try {
// 			const payload = JSON.stringify(data);
// 			const ack = await this.jetstream.publish(subject, this.codec.encode(payload), options);

// 			appLogger.info("[NATS] Message published to JetStream", {
// 				subject,
// 				stream: ack.stream,
// 				sequence: ack.seq,
// 				dataSize: payload.length,
// 				duplicate: ack.duplicate || false,
// 			});

// 			return {
// 				stream: ack.stream,
// 				seq: ack.seq,
// 			};
// 		} catch (error) {
// 			appLogger.error("[NATS] JetStream publish failed", {
// 				subject,
// 				error: error instanceof Error ? error.message : "Unknown error",
// 			});
// 			throw error;
// 		}
// 	}

// 	/**
// 	 * Get JetStream client for advanced operations
// 	 */
// 	getJetStream(): JetStreamClient | null {
// 		return this.jetstream;
// 	}

// 	async close(): Promise<void> {
// 		if (this.connection) {
// 			appLogger.info("[NATS] Closing connection");
// 			await this.connection.close();
// 			this.connection = null;
// 			this.jetstream = null;
// 			this.subscriptions.clear();
// 		}
// 	}

// 	isConnected(): boolean {
// 		return this.connection !== null && !this.connection.isClosed();
// 	}

// 	getConnection(): NatsConnection | null {
// 		return this.connection;
// 	}
// }

// export const natsClient = new NatsClientService();
