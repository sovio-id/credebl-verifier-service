import "dotenv/config";
import { apiKeyRepository } from "../db/repositories/api-key.repository";
import { generateApiKey, hashApiKey } from "../services/api-key.util";

async function main() {
	const name = process.argv[2];
	if (!name) {
		console.error("Usage: bun run scripts/create-api-key.ts <key-name>");
		process.exit(1);
	}

	const apiKey = await generateApiKey();
	const keyHash = await hashApiKey(apiKey);

	const created = await apiKeyRepository.create({
		name,
		keyHash,
		scopes: "read,write",
		isActive: true,
	});

	console.log("API Key created successfully!");
	console.log(`Name: ${created.name}`);
	console.log(`Key: ${apiKey}`);
	console.log(`ID: ${created.id}`);
	console.log(`\n⚠️  Save this key - it won't be shown again!`);
}

main().catch(console.error);
