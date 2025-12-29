FROM oven/bun:1.3.3-alpine

WORKDIR /app

# -----------------------------
# Copy root manifests first
# -----------------------------
COPY package.json bun.lock turbo.json ./

# -----------------------------
# Copy all workspace package.json files (needed for workspace:* deps)
# -----------------------------
COPY apps/server/package.json apps/server/package.json
COPY packages/config/package.json packages/config/package.json

# -----------------------------
# Install all dependencies (root + workspaces)
# -----------------------------
RUN bun install
RUN bun install @libsql/client
# -----------------------------
# Copy full source code AFTER install
# -----------------------------
COPY . .
RUN mkdir -p /app/data && chmod 777 /app/data

# -----------------------------
# Build the server
# -----------------------------
WORKDIR /app/apps/server
RUN bun run build

EXPOSE 3000

# -----------------------------
# Run built output
# -----------------------------

# CMD ["bun", "run", "start"]
CMD ["sh", "-c", "bun run db:generate && bun run db:migrate && bun run start"]