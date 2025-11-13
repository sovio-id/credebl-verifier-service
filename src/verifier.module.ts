// src/verifier/verifier.module.ts

import { HttpModule } from "@nestjs/axios";
import { Module } from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { VerifierController } from "./verifier.controller";
import { VerifierService } from "./verifier.service";

@Module({
	imports: [
		ConfigModule.forRoot({
			isGlobal: true,
			envFilePath: [".env"],
		}),
		HttpModule.registerAsync({
			imports: [ConfigModule],
			inject: [ConfigService],
			useFactory: (cfg: ConfigService) => ({
				timeout: cfg.get<number>("CREDEBL_TIMEOUT_MS") ?? 10_000,
				maxRedirects: 3,
			}),
		}),
	],
	controllers: [VerifierController],
	providers: [VerifierService],
	exports: [VerifierService],
})
export class VerifierModule {}
