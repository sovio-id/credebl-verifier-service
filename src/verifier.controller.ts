// biome-ignore-all lint/suspicious/noExplicitAny: reason
import {
	Body,
	Controller,
	Get,
	HttpCode,
	HttpStatus,
	Post,
} from "@nestjs/common";
import { ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger";
import { HealthDto } from "./dto/health.dto";
import type { PresentationRequestDto } from "./dto/verification.dto";
import type { VerifierService } from "./verifier.service";

@ApiTags("verifier")
@Controller("verifier")
export class VerifierController {
	constructor(private readonly verifierService: VerifierService) {}

	@Get("health")
	@ApiOperation({ summary: "Health check (light)" })
	@ApiResponse({ status: 200, description: "OK", type: HealthDto })
	health(): HealthDto {
		return { status: "ok", uptime: process.uptime() };
	}

	@Post()
	@HttpCode(HttpStatus.ACCEPTED) // 202 — accepted for async processing
	@ApiOperation({
		summary: "Create a presentation (OID4VP)",
		description: `
      This endpoint creates an **OID4VP presentation request** by delegating to the CREDEBL service.

      ### Flow:
      1. Accepts a payload following the OpenID4VP (OID4VC) specification.
      2. Validates whether it's either a *Presentation Exchange (PEX)* or *DCQL* payload (mutually exclusive).
      3. Forwards the request to CREDEBL for generation of a verifiable presentation session.
      4. CREDEBL response metadata.

      ### Notes:
      - Only one of \`presentationExchange\` or \`dcql\` must be present in the request body.
      - The request can include an optional \`requestSigner\` configuration.
    `,
	})
	@ApiResponse({ status: 201, description: "Presentation request accepted" })
	@ApiResponse({ status: 400, description: "Bad request" })
	@ApiResponse({ status: 502, description: "Upstream (CREDEBL) failure" })
	async create(@Body() dto: PresentationRequestDto) {
		const result = await this.verifierService.createPresentation(dto);
		// keep response minimal; include correlationId to help tracing
		return {
			message: "Presentation request submitted",
			data: result,
		};
	}
}
