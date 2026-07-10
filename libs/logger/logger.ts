import type { MiddlewareHandler } from "hono";
import { logger } from "hono/logger";
import { v4 as uuidv4 } from "uuid";

/**
 * Generate a unique request ID for tracking
 */
const generateRequestId = (): string => {
	return uuidv4();
};

/**
 * Custom logger configuration for Hono
 * Provides detailed request/response logging with timestamps
 */
export const createLogger = (): MiddlewareHandler => {
	return logger((message: string, ...rest: string[]) => {
		console.log(message, ...rest);
	});
};

/**
 * Default logger instance
 * Can be used directly with app.use(honoLogger)
 */
export const honoLogger = createLogger();

/**
 * ANSI color codes for terminal output
 */
const colors = {
	reset: "\x1b[0m",
	gray: "\x1b[90m",
	cyan: "\x1b[36m",
	green: "\x1b[32m",
	yellow: "\x1b[33m",
	red: "\x1b[31m",
	blue: "\x1b[34m",
	magenta: "\x1b[35m",
	bold: "\x1b[1m",
};

/**
 * Custom formatted logger with additional context and colors
 * Formats: [timestamp] [requestId] [method] path - status response_time
 */
export const customLogger = (): MiddlewareHandler => {
	return async (c, next) => {
		const start = Date.now();
		const method = c.req.method;
		const path = c.req.path;
		const timestamp = new Date().toISOString();
		const correlationIdFromHeader = c.req.raw.headers.get("x-correlation-id");
		const requestId = correlationIdFromHeader || generateRequestId();

		// Store request ID in context for use in application logs
		c.set("requestId", requestId);

		// Color code for HTTP methods
		const getMethodColor = (m: string) => {
			switch (m) {
				case "GET":
					return colors.cyan;
				case "POST":
					return colors.green;
				case "PUT":
					return colors.yellow;
				case "PATCH":
					return colors.magenta;
				case "DELETE":
					return colors.red;
				default:
					return colors.reset;
			}
		};

		// Log incoming request with colors
		console.log(
			`${colors.gray}[${timestamp}]${colors.reset} ${colors.yellow}[${requestId}]${colors.reset} ${colors.blue}-->${colors.reset} ${getMethodColor(method)}${colors.bold}${method}${colors.reset} ${colors.cyan}${path}${colors.reset}`,
		);

		await next();

		const end = Date.now();
		const responseTime = end - start;
		const status = c.res.status;

		// Determine color based on status code
		const getStatusColor = (s: number) => {
			if (s >= 500) return colors.red;
			if (s >= 400) return colors.yellow;
			if (s >= 300) return colors.cyan;
			return colors.green;
		};

		const statusColor = getStatusColor(status);
		const logLevel = status >= 500 ? "🔴" : status >= 400 ? "🟡" : "🟢";

		// Log response with colors
		console.log(
			`${colors.gray}[${timestamp}]${colors.reset} ${colors.yellow}[${requestId}]${colors.reset} ${logLevel} ${colors.blue}<--${colors.reset} ${getMethodColor(method)}${colors.bold}${method}${colors.reset} ${colors.cyan}${path}${colors.reset} ${statusColor}${status}${colors.reset} ${colors.magenta}${responseTime}ms${colors.reset}`,
		);
	};
};

/**
 * Application logger utility functions
 * Use these for logging application events, not HTTP requests
 */
export const appLogger = {
	info: (message: string, data?: unknown, requestId?: string) => {
		const timestamp = new Date().toISOString();
		const reqId = requestId
			? `${colors.yellow}[${requestId}]${colors.reset} `
			: "";
		console.log(
			`${colors.gray}[${timestamp}]${colors.reset} ${reqId}${colors.green}[INFO]${colors.reset} ${message}`,
			data
				? `\n${colors.gray}${JSON.stringify(data, null, 2)}${colors.reset}`
				: "",
		);
	},
	error: (message: string, data?: unknown, requestId?: string) => {
		const timestamp = new Date().toISOString();
		const reqId = requestId
			? `${colors.yellow}[${requestId}]${colors.reset} `
			: "";
		console.error(
			`${colors.gray}[${timestamp}]${colors.reset} ${reqId}${colors.red}[ERROR]${colors.reset} ${message}`,
			data
				? `\n${colors.gray}${JSON.stringify(data, null, 2)}${colors.reset}`
				: "",
		);
	},
	warn: (message: string, data?: unknown, requestId?: string) => {
		const timestamp = new Date().toISOString();
		const reqId = requestId
			? `${colors.yellow}[${requestId}]${colors.reset} `
			: "";
		console.warn(
			`${colors.gray}[${timestamp}]${colors.reset} ${reqId}${colors.yellow}[WARN]${colors.reset} ${message}`,
			data
				? `\n${colors.gray}${JSON.stringify(data, null, 2)}${colors.reset}`
				: "",
		);
	},
	debug: (message: string, data?: unknown, requestId?: string) => {
		const timestamp = new Date().toISOString();
		const reqId = requestId
			? `${colors.yellow}[${requestId}]${colors.reset} `
			: "";
		console.debug(
			`${colors.gray}[${timestamp}]${colors.reset} ${reqId}${colors.cyan}[DEBUG]${colors.reset} ${message}`,
			data
				? `\n${colors.gray}${JSON.stringify(data, null, 2)}${colors.reset}`
				: "",
		);
	},
};

export default honoLogger;
