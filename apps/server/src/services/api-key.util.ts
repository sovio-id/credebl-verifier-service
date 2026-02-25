const ALGORITHM = "SHA-256";

export async function hmacHash(secret: string, data: string): Promise<string> {
	const encoder = new TextEncoder();
	const keyData = encoder.encode(secret);
	const messageData = encoder.encode(data);

	const cryptoKey = await crypto.subtle.importKey(
		"raw",
		keyData,
		{ name: "HMAC", hash: ALGORITHM },
		false,
		["sign"],
	);

	const signature = await crypto.subtle.sign("HMAC", cryptoKey, messageData);
	return Array.from(new Uint8Array(signature))
		.map((b) => b.toString(16).padStart(2, "0"))
		.join("");
}

export async function generateApiKey(): Promise<string> {
	const array = new Uint8Array(32);
	crypto.getRandomValues(array);
	return Array.from(array)
		.map((b) => b.toString(16).padStart(2, "0"))
		.join("");
}

export async function hashApiKey(apiKey: string): Promise<string> {
	const secret = process.env.API_KEY_SECRET;
	if (!secret) {
		throw new Error("API_KEY_SECRET is not configured");
	}
	return hmacHash(secret, apiKey);
}
