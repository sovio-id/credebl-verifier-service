import { appLogger } from "@verifier-server/logger";
import axios, {
	type AxiosInstance,
	type AxiosRequestConfig,
	type AxiosResponse,
} from "axios";

/**
 * HTTP Client Service for making external API calls
 * Provides a wrapper around axios with logging and error handling
 */
export class HttpClientService {
	private axiosInstance: AxiosInstance;

	constructor(baseURL?: string, timeout = 30000) {
		this.axiosInstance = axios.create({
			baseURL,
			timeout,
			headers: {
				"Content-Type": "application/json",
			},
		});

		// Request interceptor for logging
		this.axiosInstance.interceptors.request.use(
			(config) => {
				appLogger.info("[HTTP Client] Outgoing request", {
					method: config.method?.toUpperCase(),
					url: config.url,
					baseURL: config.baseURL,
				});
				return config;
			},
			(error) => {
				appLogger.error("[HTTP Client] Request error", {
					error: error.message,
				});
				return Promise.reject(error);
			},
		);

		// Response interceptor for logging
		this.axiosInstance.interceptors.response.use(
			(response) => {
				appLogger.info("[HTTP Client] Response received", {
					status: response.status,
					url: response.config.url,
				});
				return response;
			},
			(error) => {
				if (error.response) {
					appLogger.error("[HTTP Client] Response error", {
						status: error.response.status,
						url: error.config?.url,
						data: error.response.data,
					});
				} else if (error.request) {
					appLogger.error("[HTTP Client] No response received", {
						url: error.config?.url,
					});
				} else {
					appLogger.error("[HTTP Client] Request setup error", {
						error: error.message,
					});
				}
				return Promise.reject(error);
			},
		);
	}

	/**
	 * GET request
	 */
	async get<T = any>(
		url: string,
		config?: AxiosRequestConfig,
	): Promise<AxiosResponse<T>> {
		return this.axiosInstance.get<T>(url, config);
	}

	/**
	 * POST request
	 */
	async post<T = any>(
		url: string,
		data?: any,
		config?: AxiosRequestConfig,
	): Promise<AxiosResponse<T>> {
		return this.axiosInstance.post<T>(url, data, config);
	}

	/**
	 * PUT request
	 */
	async put<T = any>(
		url: string,
		data?: any,
		config?: AxiosRequestConfig,
	): Promise<AxiosResponse<T>> {
		return this.axiosInstance.put<T>(url, data, config);
	}

	/**
	 * PATCH request
	 */
	async patch<T = any>(
		url: string,
		data?: any,
		config?: AxiosRequestConfig,
	): Promise<AxiosResponse<T>> {
		return this.axiosInstance.patch<T>(url, data, config);
	}

	/**
	 * DELETE request
	 */
	async delete<T = any>(
		url: string,
		config?: AxiosRequestConfig,
	): Promise<AxiosResponse<T>> {
		return this.axiosInstance.delete<T>(url, config);
	}

	/**
	 * Update default headers
	 */
	setHeader(key: string, value: string): void {
		this.axiosInstance.defaults.headers.common[key] = value;
	}

	/**
	 * Remove a header
	 */
	removeHeader(key: string): void {
		delete this.axiosInstance.defaults.headers.common[key];
	}

	/**
	 * Get the underlying axios instance for advanced usage
	 */
	getAxiosInstance(): AxiosInstance {
		return this.axiosInstance;
	}
}

// Create a default instance
export const httpClientService = new HttpClientService();

// Export factory function for creating custom instances
export const createHttpClient = (baseURL?: string, timeout?: number) => {
	return new HttpClientService(baseURL, timeout);
};
