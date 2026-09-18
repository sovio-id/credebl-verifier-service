# Verifier Plugins Examples

This directory contains example plugins demonstrating how to extend the verifier-service with custom logic.

## Quick Start

### Option 1: No Plugins (Default Generic Behavior)

```typescript
// libs/plugins/plugins.config.ts
export const pluginsConfig = {
  plugins: [],
};
```

### Option 2: Single Built-in Plugin

```typescript
// libs/plugins/plugins.config.ts
export const pluginsConfig = {
  plugins: [
    {
      name: "boarding-pass",
      enabled: true,
      priority: 10,
      config: {},
    },
  ],
};
```

### Option 3: Multiple Local Plugins

Copy plugins to `libs/plugins/impl/` and configure:

```typescript
// libs/plugins/plugins.config.ts
export const pluginsConfig = {
  plugins: [
    {
      name: "boarding-pass",
      enabled: true,
      priority: 10,
    },
    {
      name: "baggage-tracker",
      enabled: true,
      priority: 20,
    },
  ],
};
```

### Option 4: External npm Packages

```bash
# Install private plugins
npm install @myorg/verifier-plugins
```

```typescript
// libs/plugins/plugins.config.ts
export const pluginsConfig = {
  plugins: [
    {
      name: "@myorg/verifier-boarding-pass",
      enabled: true,
      priority: 10,
    },
  ],
};
```

### Option 5: Environment Variable

```bash
# .env
VERIFIER_PLUGINS="@myorg/plugin-a,@myorg/plugin-b"
```

## Plugin API

### Interface

```typescript
interface VerificationPlugin {
  name: string;
  version: string;
  description?: string;
  enabled: boolean;
  priority: number;
  config?: Record<string, unknown>;
  
  resolveIntent?: (params: IntentParams) => string | undefined;
  validateRequest?: (params: Record<string, unknown>) => ValidationResult;
  getSessionData?: (params: Record<string, unknown>) => Record<string, unknown>;
  transformPayload?: (payload: PublishPayload, session: PluginSession) => PublishPayload | undefined;
  extractAttributes?: (response: VerificationResponse) => Record<string, unknown>;
}
```

### Hooks

| Hook | Purpose | When Called |
|------|---------|--------------|
| `resolveIntent` | Determine VC intent to use | During session creation |
| `validateRequest` | Validate incoming params | After request validation |
| `getSessionData` | Extract data to store in DB | During session creation |
| `transformPayload` | Modify NATS payload | When webhook receives response |
| `extractAttributes` | Extract credential data | When webhook receives response |

## Example: Adding Boarding Pass Plugin

1. Copy plugin:
```bash
cp -r verifier-plugins-examples/plugins/boarding-pass libs/plugins/impl/
```

2. Update config:
```typescript
// libs/plugins/plugins.config.ts
export const pluginsConfig = {
  plugins: [
    { name: "boarding-pass", enabled: true, priority: 10, config: {} },
  ],
};
```

3. Use API:
```bash
curl -X POST /verifier/presentation/check-ins \
  -d '{"consentDatetimeUtc": "2025-01-01T00:00:00Z", "pluginParams": {"boardingPassString": "M1TICKET/DATA"}}'
```

## Priority

Lower priority = runs first. Generic plugin has priority 9999 (runs last as fallback).

## Testing

```bash
# Start service with no plugins
npm run dev

# Test with boarding pass
curl -X POST http://localhost:3000/verifier/presentation/check-ins \
  -H "Content-Type: application/json" \
  -H "X-API-Key: your-api-key" \
  -d '{
    "consentDatetimeUtc": "2025-01-01T00:00:00Z",
    "pluginParams": {
      "boardingPassString": "M1TICKET/DATA"
    }
  }'
```