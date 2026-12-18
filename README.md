# credebl-verifier-service

credebl-verifier-service is a verifier service for relying parties (airports) working with dedicated credo agents. It enables airports to receive and cryptographically verify the digital identity and travel credentials of passengers in real time.

## Overview

The credebl-verifier-service integrates with [CREDEBL](https://credebl.id) to create and manage OpenID4VP (OpenID for Verifiable Presentations) verification sessions. Airports acting as relying parties can request a passenger's digital credentials, receive the presentation response, and verify its digital signature and claims before granting access (for example, at check-in or boarding).

### Key features

- Create verification sessions for multiple intents such as `IDENTITY_VERIFICATION`, `AGE_VERIFICATION`, `ADDRESS_VERIFICATION`, `CREDENTIAL_VERIFICATION`, and `WEB_CHECKING`.
- Choose the request response mode (`direct_post.jwt`, etc.) and signer method (`DID`, `X509_P256`, `X509_ED25519`).
- Receive presentation results via webhook and track acknowledgment through NATS messaging.
- Persist verification session state (thread id, acknowledgment status, response-fetched status) in a SQLite database.
- Self-serve OpenAPI documentation and Swagger UI.
- Health check endpoint for monitoring and load balancers.

## Architecture

```
                     ┌──────────────────────────────┐
                     │      verifier-service        │
                     │                              │
   Airport / Relying │  POST /api/verification-     │
   Party application │      session                 │
   ─────────────────►│                              │
                     │  OpenAPIHono (Hono)          │──────────► CREDEBL
                     │  ┌────────────────────────┐  │   create presentation
                     │  │ verification sessions  │  │   request / receive
                     │  └────────────────────────┘  │   response
                     │                              │
                     │  NATS ── verification.ack    │
                     │  SQLite (drizzle-orm)        │
                     └──────────────────────────────┘
```

## Tech stack

- [Bun](https://bun.sh) runtime and package manager
- [Hono](https://hono.dev) (OpenAPIHono) HTTP framework
- [CREDEBL](https://credebl.id) verifiable credential platform
- [NATS](https://nats.io) messaging for acknowledgment updates
- [Drizzle ORM](https://orm.drizzle.team) + SQLite for persistence
- [Turborepo](https://turbo.build/repo) monorepo tooling

## Getting started

### Prerequisites

- [Bun](https://bun.sh/docs/installation) >= 1.3.x
- Access to a CREDEBL instance with a verifier account
- A NATS server

### Installation

```sh
bun install
```

### Configuration

Copy the environment template and fill in your values:

```sh
cp apps/server/.env.example apps/server/.env
```

| Variable               | Description                                                        |
| ---------------------- | ------------------------------------------------------------------ |
| `BETTER_AUTH_SECRET`   | Secret used for client authentication                              |
| `BETTER_AUTH_URL`      | Base URL of the auth service                                        |
| `CORS_ORIGIN`          | Comma-separated list of allowed CORS origins                        |
| `CREDEBL_BASE_URL`     | Base URL of the CREDEBL instance                                   |
| `CREDEBL_CLIENT_ID`    | CREDEBL client identifier                                          |
| `CREDEBL_CLIENT_SECRET`| CREDEBL client secret                                              |
| `CREDEBL_VERIFIER_ID`  | CREDEBL verifier identifier                                        |
| `NATS_SERVERS`         | NATS server address, e.g. `localhost:4223`                         |

### Running locally

```sh
bun run dev:server
```

Server runs at `http://localhost:3000`.

- OpenAPI spec: `http://localhost:3000/openapi.json`
- Swagger UI: `http://localhost:3000/docs`
- Health check: `http://localhost:3000/health`

### Database

```sh
# generate the drizzle migrations
bun run --filter server db:generate

# apply migrations
bun run --filter server db:migrate
```

### Building and running

```sh
bun run build
bun run start
```

### Docker

```sh
docker build -t credebl-verifier-service .
docker run -p 3000:3000 --env-file apps/server/.env credebl-verifier-service
```

## API endpoints

| Method | Path                       | Description                                         |
| ------ | -------------------------- | --------------------------------------------------- |
| GET    | `/health`                  | Health check                                        |
| POST   | `/api/verification-session`| Create a new verification session                   |
| POST   | `/webhook`                 | Receive presentation result from CREDEBL            |
| GET    | `/openapi.json`            | OpenAPI specification                               |
| GET    | `/docs`                    | Swagger UI                                          |

### Create a verification session

```sh
curl -X POST \
  "http://localhost:3000/api/verification-session?intent=IDENTITY_VERIFICATION&responseMode=direct_post.jwt&signerMethod=DID" \
  -H "Content-Type: application/json" \
  -d '{"appIdentifierId":"<your-app-identifier-id>"}'
```

## Project structure

```
apps/
  server/          # Hono API server (verification sessions, webhook)
    src/
      client/      # CREDEBL client
      client-auth/ # CREDEBL authentication
      db/          # Drizzle schema and repositories
      routes/      # OpenAPI routes and handlers
      services/    # NATS client/subscriber, HTTP client
libs/
  logger/          # shared application logger
  types/           # shared types
packages/
  config/          # shared TypeScript configuration
```

## Contributing

Contributions are welcome. Please open an issue to discuss significant changes before submitting a pull request.

This project follows the [Developer Certificate of Origin (DCO)](https://developercertificate.org/). Sign off every commit:

```sh
git commit -s -m "your message"
```

## Project status and governance

credebl-verifier-service is intended to become part of the [CREDEBL](https://credebl.id) project under [LF Decentralized Trust](https://www.lfdecentralizedtrust.org/). Until that transition is complete it is maintained by AYANWORKS.

## License

Copyright 2025-2026 AYANWORKS.

Licensed under the [Apache License, Version 2.0](./LICENSE). See [NOTICE](./NOTICE) for attribution.