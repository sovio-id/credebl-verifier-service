// biome-ignore-all lint/suspicious/noExplicitAny: reason
import {
	BadGatewayException,
	GatewayTimeoutException,
	Injectable,
	Logger,
} from "@nestjs/common";
// import { PresentationRequestDto } from './dto/presentation-request.dto';
// import { CredeblClient } from '../credebl/credebl.client';
import type { ConfigService } from "@nestjs/config";
import type { PresentationRequestDto } from "./dto/verification.dto";

@Injectable()
export class VerifierService {
	private readonly logger = new Logger(VerifierService.name);

	constructor(
		// private readonly credeblClient: CredeblClient,
		private readonly config: ConfigService,
	) {}

	/**
	 * Create presentation by delegating to CREDEBL.
	 * Returns the raw CREDEBL response (or appropriate error).
	 */
	async createPresentation(
		dto: PresentationRequestDto,
		correlationId?: string,
	) {
		const credeblPayload = {
			requestSigner: dto.requestSigner,
			presentationExchange: dto.presentationExchange,
			dcql: dto.dcql,
			responseMode: dto.responseMode,
			correlationId:
				correlationId ?? dto._oneOfCheck ?? `verifier-${Date.now()}`,
			metadata: {
				origin: this.config.get<string>("SERVICE_NAME") ?? "verifier",
				timestamp: new Date().toISOString(),
			},
			callback: {
				url: this.config.get<string>("CREDEBL_CALLBACK_URL") ?? undefined,
			},
		};

		this.logger.log(
			`Creating presentation at CREDEBL for correlation=${credeblPayload.correlationId}`,
		);

		// try {
		//   const resp = await this.credeblClient.createPresentationRequest(credeblPayload, {
		//     headers: {
		//       'x-correlation-id': correlationId ?? credeblPayload.correlationId,
		//     },
		//   });

		// Optionally validate shape of resp here
		// return {
		//   provider: 'credebl',
		//   providerResponse: resp,
		//   correlationId: credeblPayload.correlationId,
		// };
	}
	catch(err) {
		// CredeblClient throws an object with name/status/body
		const e: any = err;
		// Map to appropriate HTTP exception
		if (e?.name === "CredeblError") {
			if (e.status === 504 || e.message?.includes("timeout")) {
				throw new GatewayTimeoutException("CREDEBL request timed out");
			}
			// treat non-2xx from third-party as Bad Gateway
			throw new BadGatewayException(
				`CREDEBL error${e.status ? ` (status ${e.status})` : ""}`,
			);
		}

		// fallback
		this.logger.error("Unexpected error when calling CREDEBL", err);
		throw new BadGatewayException("Failed to create presentation");
	}
}
// }
