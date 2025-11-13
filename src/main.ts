import { NestFactory } from "@nestjs/core";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import helmet from "helmet";
import { VerifierModule } from "./verifier.module";

async function bootstrap() {
	const app = await NestFactory.create(VerifierModule);

	const isProd = process.env.NODE_ENV === "production";
	app.enableCors();

	if (!isProd) {
		// Swagger config
		const config = new DocumentBuilder()
			.setTitle("Verifier API")
			.setDescription("API docs for Verifier service")
			.setVersion("1.0")
			// Bearer auth (JWT) example
			.addBearerAuth(
				{ type: "http", scheme: "bearer", bearerFormat: "JWT" },
				"access-token",
			)
			// If you use OAuth2, you can add OAuth2 config here
			.build();

		const document = SwaggerModule.createDocument(app, config, {
			// optionally include/exclude controllers or DTOs here
			// extraModels: []
		});

		// optionally write out the openapi.json file for CI / tools
		// import { writeFileSync } from 'fs'; writeFileSync('./openapi.json', JSON.stringify(document));

		// Optional basic auth to protect /docs even in non-prod env
		app.use(helmet());

		SwaggerModule.setup("docs", app, document, {
			swaggerOptions: {
				persistAuthorization: true,
			},
		});

		// Expose raw JSON for tooling at /docs-json
		app.getHttpAdapter().get("/docs-json", (_req, res) => {
			res.json(document);
		});
		console.log("Swagger enabled at /docs (and /docs-json)");
	} else {
		console.log("Swagger disabled in production");
	}

	await app.listen(process.env.PORT ? +process.env.PORT : 3000);
	console.log(
		"Verifier service started at port:",
		process.env.PORT ? +process.env.PORT : 3000,
	);
}
bootstrap();
