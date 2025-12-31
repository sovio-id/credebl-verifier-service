import { connect, type NatsConnection } from "@nats-io/transport-node";
// import { NatsConnection } from "@nats-io/nats-core";
import { jetstream, jetstreamManager, type JetStreamClient, type JetStreamPublishOptions } from "@nats-io/jetstream";
import assert from "node:assert";
import { appLogger } from "@verifier-server/logger";

const sc = new TextEncoder();
const sd = new TextDecoder();
let nc: NatsConnection;
let jsc: JetStreamClient | null = null;;
type NatsServerConfig = {
    servers: string;
    user: string;
    pass: string;
};

const serverMap = new Map<string, NatsServerConfig>([
    // [
    //     "hub",
    //     { servers: "10.0.0.9:4222", user: "sys", pass: "sys_password" },
    // ],
    // [
    //     "del",
    //     { servers: "10.0.0.10:4221", user: "sys", pass: "sys_password" },
    // ],
    [
        "blr",
        { servers: "10.0.0.232:4221", user: "sys", pass: "sys_password" },
    ]
]);

export async function getNATSConnection(server = "blr") {
    const hubConfig = serverMap.get(server);

    if (nc) {
        console.log("Using existing NATS connection");
        return nc;
    }

    console.log(`Connecting to NATS - server :${JSON.stringify(hubConfig)}`);
    nc = await connect(hubConfig);
    console.log(`Successfully Connected to NATS ${nc.getServer()}`);
    return nc;
}

export async function getJetStreamClient() {
    if (jsc) {
        console.log("Using existing JetStream client");
        return jsc;
    }

    console.log("Attempting to Connect to NATS ..");
    const nc = await getNATSConnection();
    const js = jetstream(nc);
    jsc = js;
    console.log("Successfully Connected to JetStream");
    return js;
}

function doSomething(x: unknown) {
    assert(x !== null && x !== undefined, "x must be defined");
  // x is now non-null / non-undefined at runtime
}


export async function ensureStreamExists(streamName: string) {
    const nc = await getNATSConnection();
    const jsm = await jetstreamManager(nc);

     // ensure the stream exists
    try {
        const details = await jsm.streams.info(streamName);
        console.log(`Stream ${streamName} already exists`, details);
    } catch (err) {
        console.log(`Stream ${streamName} does not exist. Creating...`);
        await jsm.streams.add({
            name: streamName,
            subjects: [`${streamName}.*`],
        });
    }
}

    /**
     * Publish to JetStream with guaranteed delivery
     * Returns acknowledgment from JetStream with stream name and sequence number
     */
    export async function  publishToJetStream(subject: string, payload: any, options?: JetStreamPublishOptions): Promise<{ stream: string; seq: number }> {
        assertDefined(subject, "Subject is required for publishing");
    assertDefined(payload, "payload is required for publishing");

     try {

     const js = await getJetStreamClient();

    const ack = await js.publish(
        `${subject}.created`,
        sc.encode(JSON.stringify(payload))
    );
    
    appLogger.info("[NATS] Message published to JetStream", {
                subject,
                stream: ack.stream,
                sequence: ack.seq,
                dataSize: payload.length,
                duplicate: ack.duplicate || false,
            });

            return {
                stream: ack.stream,
                seq: ack.seq,
            };

        
        } catch (error) {
            appLogger.error("[NATS] JetStream publish failed", {
                subject,
                error: error instanceof Error ? error.message : "Unknown error",
            });
            throw error;
        }
    }

    

export function assertDefined<T>(
    v: T,
    msg = "Value must be defined"
): asserts v is NonNullable<T> {
    assert(v !== null && v !== undefined, msg);
}


	export async function subscribe(subject: string, handler: (data: any) => void | Promise<void>): Promise<void> {
		
		try {
			appLogger.info("[NATS] Setting up subscription", {
				subject,
			});
        const nc =  await getNATSConnection();
			const subscription = nc .subscribe(subject);

			(async () => {
				for await (const msg of subscription) {
					try {
						const rawData = sd.decode(msg.data);
						const data = JSON.parse(rawData);
						await handler(data);
					} catch (error) {
						appLogger.error("[NATS] Error processing subscribed message", {
							subject,
							error: error instanceof Error ? error.message : "Unknown error",
						});
					}
				}				
			})();

			appLogger.info("[NATS] Subscription active", {
				subject,
			});
		} catch (error) {			
			appLogger.error("[NATS] Failed to set up subscription", {
				subject,
				error: error instanceof Error ? error.message : "Unknown error",
			});
			throw error;
		}
	}