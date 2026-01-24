import { connect, nanos, type NatsConnection } from "@nats-io/transport-node";
// import { NatsConnection } from "@nats-io/nats-core";
import { AckPolicy, DeliverPolicy, jetstream, jetstreamManager, RetentionPolicy, type JetStreamClient, type JetStreamManager, type JetStreamPublishOptions } from "@nats-io/jetstream";
import assert from "node:assert";
import { appLogger } from "@verifier-server/logger";
import { biometricRepository } from "@/foreign-db/repositories/biometric.repository";

const sc = new TextEncoder();
const sd = new TextDecoder();
let nc: NatsConnection;
let jsc: JetStreamClient | null = null;;
type NatsServerConfig = {
    servers: string;
    user: string;
    pass: string;
};


		if (!process.env.NATS_SERVERS || !process.env.NATS_USER || !process.env.NATS_PASS) {
			appLogger.error('[NATS] Missing required environment variables', {
				hasNatsServers: !!process.env.NATS_SERVERS,
				hasNatsUser: !!process.env.NATS_USER,
				hasNatsPass: !!process.env.NATS_PASS,
			});
			throw new Error('NATS configuration is incomplete. Please check environment variables.');
		}

const serverMap = new Map<string, NatsServerConfig>([    
    [
        "leaf",
        { servers: process.env.NATS_SERVERS , user: process.env.NATS_USER, pass: process.env.NATS_PASS },
    ]
]);

export async function getNATSConnection(server = "leaf") {
    const hubConfig = serverMap.get(server);

    if (nc) {
        console.log("Using existing NATS connection");
        return nc;
    }

    console.log(`Connecting to NATS - server :${JSON.stringify(hubConfig?.servers)}`);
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


export async function ensureStreamExists(jsm: JetStreamManager, streamName: string) {    

     // ensure the stream exists
    try {
    //    await jsm.streams.delete(streamName);
        const details = await jsm.streams.info(streamName);
        console.log(`Stream ${streamName} already exists`, details);
    } catch (err) {
        console.log(`Stream ${streamName} does not exist. Creating...`);
        await jsm.streams.add({
            name: streamName,
            subjects: [`${streamName}.>`],
            retention: RetentionPolicy.Workqueue,
        });
    }
}

    export async function ensureConsumer(
    jsm: JetStreamManager,
    stream: string,
    consumer: string,
    subjects?: string[]
    ) {
    try {
    //    await jsm.consumers.delete(stream, consumer);
        const consumerIfo = await jsm.consumers.info(stream, consumer);
        console.log(`[NATS] Consumer '${consumer}' already exists`, consumerIfo);
    } catch {
        console.log(`[NATS] Creating consumer '${consumer}'`);

        await jsm.consumers.add(stream, {
        durable_name: consumer,
        ack_policy: AckPolicy.Explicit,
        deliver_policy: DeliverPolicy.All,
        "filter_subjects": subjects,       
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
        `${subject}`,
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
			const subscription = nc.subscribe(subject);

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


    export async function initializeConsumer() {
        try {
            appLogger.info("[NATS] Initializing NATS Consumer...");

            const nc = await getNATSConnection();
            const jsm = await jetstreamManager(nc);
            // Ensure required streams exist

            const consumerStream = process.env.STREAM_NAME??"presentation";
            const consumer = process.env.PRESENTATION_CONSUMER??"airport_verifier_consumer";
            const filter_subjects = [`${consumerStream}.${process.env.SUBJECT_SUBMIT??"submit"}`];
           
            await ensureStreamExists(jsm, consumerStream);
            await ensureConsumer(jsm, consumerStream, consumer, filter_subjects);
                              
            const js = jetstream(nc);

             // retrieve an existing consumer
               const c = await js.consumers.get(consumerStream, consumer);

               //TODO: Check better way to consume data
            while (true) {
            console.log("waiting for messages to consume...");
            const messages = await c.consume();
            
            try {
                for await (const m of messages) {
                console.log(`\nReceived message seq# ${m.seq} :: on subject ${m.subject}:`);                               
                const data = JSON.parse(new TextDecoder().decode(m.data));
                console.log(`Boarding string data: ${data}`);
                try {
                const session = await biometricRepository.create({
                    boardingString: "sample_boarding_string",
                    faceB64: 'test',//new TextDecoder().decode(m.data),
                    rawData: data,
                });
                console.log("Inserted biometric data:", session);    
                const sessionId = data.metadata.threadId;  
                
                const notifyStream = process.env.STREAM_NOTIFY??"notify";
                const subjectName = `${notifyStream}.${process.env.SUBJECT_PRESENTATION}.${process.env.SUBJECT_ACK}.${process.env.AIRPORT_CODE??""}.${sessionId}`; 
                await ensureStreamExists(jsm, notifyStream);

                const payloadToPublish = {
                    sessionId: sessionId,
                    status: "RECEIVED",
                    timestamp: new Date().toISOString(),
                    airportCode: process.env.AIRPORT_CODE??"",
                }
                                    
                //await ensureStreamExists(streamName);
                // Publish to JetStream for guaranteed delivery
                const jsAck = await publishToJetStream(subjectName, payloadToPublish);					
                
                appLogger.info("[WEBHOOK] Published presentation response to JetStream", {
                    threadId: sessionId,
                    subject: subjectName,
                    stream: jsAck.stream,
                    sequence: jsAck.seq,
                   },  sessionId);
                                                                                                                 
                m.ack();
                 } catch (err) {
                        console.log(`airport gallery insertion failed: ${err.message}`);                     
                }

                }
            } catch (err) {
                console.log(`consume failed: ${err.message}`);
            }
            }

            appLogger.info("[NATS] NATS Consumer initialized successfully");
        } catch (error) {
            appLogger.error("[NATS] Failed to initialize NATS Consumer", {
                error: error instanceof Error ? error.message : "Unknown error",
            });
            throw error;
        }
    }   


        export async function initializeRevokeConsentConsumer() {
        try {
            appLogger.info("[NATS] Initializing NATS Consumer for revoke consent...");

            const nc = await getNATSConnection();
            const jsm = await jetstreamManager(nc);
            // Ensure required streams exist

            const consumerStream = process.env.STREAM_NAME??"presentation";
            const consumer = process.env.CONSENT_REVOCATION_CONSUMER??"consent_revocation_consumer";    
            const filter_subjects = [`${consumerStream}.${process.env.SUBJECT_CONSENT??"consent"}.${process.env.SUBJECT_REVOKE??"revoke"}`];
           
            await ensureStreamExists(jsm, consumerStream);
           
            await ensureStreamExists(jsm, consumerStream);
            await ensureConsumer(jsm, consumerStream, consumer, filter_subjects);
                              
            const js = jetstream(nc);

             // retrieve an existing consumer
               const c = await js.consumers.get(consumerStream, consumer);

               //TODO: Check better way to consume data
            while (true) {
            console.log("waiting for messages to consume...");
            const messages = await c.consume();
            
            try {
                for await (const m of messages) {
                console.log(`\nReceived message seq# ${m.seq} :: on subject ${m.subject}:`);                               
                const data = JSON.parse(new TextDecoder().decode(m.data));
                console.log(`Session Data: ${data}`);
                try {
               /// ------ Logic to delete biometric data for the sessionId ------
                const sessionId = data.sessionId;  
                
                
                const notifyStream = process.env.STREAM_NOTIFY??"notify";
                const subjectName = `${notifyStream}.${process.env.SUBJECT_CONSENT}.${process.env.SUBJECT_REVOKED}.${process.env.AIRPORT_CODE??""}.${sessionId}`; 
                await ensureStreamExists(jsm, notifyStream);

                const payloadToPublish = {
                    sessionId: sessionId,
                    status: "RECEIVED",
                    timestamp: new Date().toISOString(),
                    airportCode: process.env.AIRPORT_CODE??"",
                }
                                    
                //await ensureStreamExists(streamName);
                // Publish to JetStream for guaranteed delivery
                const jsAck = await publishToJetStream(subjectName, payloadToPublish);					
                
                appLogger.info("[WEBHOOK] Published presentation response to JetStream", {
                    threadId: sessionId,
                    subject: subjectName,
                    stream: jsAck.stream,
                    sequence: jsAck.seq,
                   },  sessionId);
                                                                                                                 
                m.ack();
                 } catch (err) {
                        console.log(`airport gallery insertion failed: ${err.message}`);                     
                }

                }
            } catch (err) {
                console.log(`consume failed: ${err.message}`);
            }
            }

            appLogger.info("[NATS] NATS Consumer initialized successfully");
        } catch (error) {
            appLogger.error("[NATS] Failed to initialize NATS Consumer", {
                error: error instanceof Error ? error.message : "Unknown error",
            });
            throw error;
        }
    }   