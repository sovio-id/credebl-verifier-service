import { connect, StringCodec } from "nats";
import type { NatsConnection } from "nats";
import { appLogger } from "@verifier-server/logger";

class NatsClientService {
	private connection: NatsConnection | null = null;
	private isConnecting = false;
	private readonly codec = StringCodec();

	private get servers() {
		return process.env.NATS_SERVERS?.split(",") || ["localhost:4223"];
	}

	async connect(): Promise<void> {
		if (this.connection) {
			appLogger.debug("[NATS] Already connected");
			return;
		}

		if (this.isConnecting) {
			appLogger.debug("[NATS] Connection in progress");
			return;
		}

		try {
			this.isConnecting = true;
			appLogger.info("[NATS] Connecting to NATS servers", { servers: this.servers });

			this.connection = await connect({
				servers: this.servers,
				reconnect: true,
				maxReconnectAttempts: -1,
				reconnectTimeWait: 1000,
			});

			appLogger.info("[NATS] Connected successfully", {
				servers: this.connection.getServer(),
			});

			this.setupConnectionHandlers();
		} catch (error) {
			appLogger.error("[NATS] Connection failed", {
				error: error instanceof Error ? error.message : "Unknown error",
				stack: error instanceof Error ? error.stack : undefined,
			});
			this.connection = null;
			throw error;
		} finally {
			this.isConnecting = false;
		}
	}

	private setupConnectionHandlers(): void {
		if (!this.connection) return;

		(async () => {
			if (!this.connection) return;

			for await (const status of this.connection.status()) {
				appLogger.info(`[NATS] Status update: ${status.type}`, {
					type: status.type,
					data: status.data,
				});

				if (status.type === "disconnect" || status.type === "error") {
					appLogger.warn("[NATS] Connection issue detected", {
						type: status.type,
						data: status.data,
					});
				}
			}
		})();
	}

	async publish(subject: string, data: any): Promise<void> {
		if (!this.connection) {
			await this.connect();
		}

		if (!this.connection) {
			throw new Error("NATS connection not established");
		}

		try {
			const payload = JSON.stringify(data);
			this.connection.publish(subject, this.codec.encode(payload));

			appLogger.info("[NATS] Message published", {
				subject,
				dataSize: payload.length,
			});
		} catch (error) {
			appLogger.error("[NATS] Publish failed", {
				subject,
				error: error instanceof Error ? error.message : "Unknown error",
			});
			throw error;
		}
	}

	async close(): Promise<void> {
		if (this.connection) {
			appLogger.info("[NATS] Closing connection");
			await this.connection.close();
			this.connection = null;
		}
	}

	isConnected(): boolean {
		return this.connection !== null && !this.connection.isClosed();
	}

	getConnection(): NatsConnection | null {
		return this.connection;
	}
}

export const natsClient = new NatsClientService();
