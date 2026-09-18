import { genericPlugin } from "./impl/generic";
import type {
	VerificationPlugin,
	PluginConfigFile,
	IntentParams,
	ValidationResult,
	PublishPayload,
	PluginSession,
	VerificationResponse,
} from "./types";

class PluginRegistry {
	private plugins = [] as VerificationPlugin[];
	private loaded = false;
	private builtInPlugins = new Map<string, () => VerificationPlugin>();

	constructor() {
		this.registerBuiltInPlugin("generic", () => genericPlugin);
	}

	private registerBuiltInPlugin(
		name: string,
		loader: () => VerificationPlugin,
	): void {
		this.builtInPlugins.set(name, loader);
	}

	public registerBuiltIn(name: string, loader: () => VerificationPlugin): void {
		this.registerBuiltInPlugin(name, loader);
	}

	public load(config: PluginConfigFile): void {
		this.plugins = [];

		const generic = { ...genericPlugin, priority: 9999 };
		this.plugins.push(generic);

		for (const pluginConfig of config.plugins) {
			const plugin = this.loadPlugin(pluginConfig.name, pluginConfig.config);
			if (plugin) {
				const instance = {
					...plugin,
					enabled: pluginConfig.enabled,
					priority: pluginConfig.priority,
					config: pluginConfig.config,
				};
				this.plugins.push(instance);
			}
		}

		this.plugins.sort((a, b) => a.priority - b.priority);
		this.loaded = true;
		console.log(
			`[Plugins] Loaded ${this.plugins.filter((p) => p.enabled).length} plugins: ${this.plugins
				.filter((p) => p.enabled)
				.map((p) => p.name)
				.join(", ")}`,
		);
	}

	private loadPlugin(
		name: string,
		_config?: Record<string, unknown>,
	): VerificationPlugin | null {
		if (this.builtInPlugins.has(name)) {
			return this.builtInPlugins.get(name)!();
		}

		try {
			const imported = require(name);
			return imported.default || imported;
		} catch {
			try {
				const path = require("path");
				const resolved = require(path.resolve(process.cwd(), name));
				return resolved.default || resolved;
			} catch {
				console.warn(`[Plugins] Plugin not found: ${name}`);
				return null;
			}
		}
	}

	public resolveIntent(params: IntentParams): string {
		for (const plugin of this.plugins) {
			if (plugin.enabled && plugin.resolveIntent) {
				const result = plugin.resolveIntent(params);
				if (result) return result;
			}
		}
		return params.requestType;
	}

	public validateRequest(params: Record<string, unknown>): ValidationResult {
		const errors: string[] = [];
		for (const plugin of this.plugins) {
			if (plugin.enabled && plugin.validateRequest) {
				const result = plugin.validateRequest(params);
				if (!result.valid && result.errors) {
					errors.push(...result.errors);
				}
			}
		}
		return { valid: errors.length === 0, errors };
	}

	public getSessionData(
		params: Record<string, unknown>,
	): Record<string, unknown> {
		let data: Record<string, unknown> = {};
		for (const plugin of this.plugins) {
			if (plugin.enabled && plugin.getSessionData) {
				const pluginData = plugin.getSessionData(params);
				data = { ...data, ...pluginData };
			}
		}
		return data;
	}

	public transformPayload(
		payload: PublishPayload,
		session: PluginSession,
	): PublishPayload {
		let result = payload;
		for (const plugin of this.plugins) {
			if (plugin.enabled && plugin.transformPayload) {
				result = plugin.transformPayload(result, session) ?? result;
			}
		}
		return result;
	}

	public extractAttributes(
		response: VerificationResponse,
	): Record<string, unknown> {
		let attributes: Record<string, unknown> = {};
		for (const plugin of this.plugins) {
			if (plugin.enabled && plugin.extractAttributes) {
				const extracted = plugin.extractAttributes(response);
				if (extracted && Object.keys(extracted).length > 0) {
					attributes = { ...attributes, ...extracted };
				}
			}
		}
		return attributes;
	}

	public isLoaded(): boolean {
		return this.loaded;
	}

	public getPlugins(): VerificationPlugin[] {
		return this.plugins;
	}
}

export const pluginRegistry = new PluginRegistry();
