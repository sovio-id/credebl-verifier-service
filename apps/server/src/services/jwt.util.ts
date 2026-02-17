export function decodeJwtPayload<T = Record<string, unknown>>(
	jwt: string,
): T | null {
	try {
		const parts = jwt.split(".");
		if (parts.length !== 3) return null;

		const payload = parts[1];
		const decoded = atob(payload.replace(/-/g, "+").replace(/_/g, "/"));
		return JSON.parse(decoded) as T;
	} catch {
		return null;
	}
}
