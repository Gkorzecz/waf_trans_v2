# ----------------------------
#        BUILD STAGE
# ----------------------------
FROM node:20-bookworm AS build

# Prevent interactive prompts during package installation
ARG DEBIAN_FRONTEND=noninteractive

WORKDIR /app

# Install SQLite and tools for native compilation
RUN apt-get update && apt-get install -y sqlite3 libsqlite3-dev curl gosu \
    && apt-get clean && rm -rf /var/lib/apt/lists/*

# Copy package.json + package-lock.json
COPY app/package*.json ./

# Install all dependencies (dev + prod)
RUN npm install

# Copy all source code
COPY app .

# Generate Prisma client and compile TypeScript
RUN npx prisma generate --schema=src/prisma/schema.prisma
RUN npm run build


# ----------------------------
#        PROD STAGE
# ----------------------------
FROM node:20-bookworm AS prod

# Prevent interactive prompts during package installation
ARG DEBIAN_FRONTEND=noninteractive

WORKDIR /app

# Install SQLite client only
RUN apt-get update && apt-get install -y sqlite3 curl gosu \
    && apt-get clean && rm -rf /var/lib/apt/lists/*

# Copy package.json / package-lock.json
COPY app/package*.json ./

# Install only production dependencies
RUN npm ci --omit=dev

# Copy build + assets + Prisma schema from the build stage
COPY --from=build /app/dist ./dist
COPY app/src/prisma/schema.prisma ./src/prisma/schema.prisma

# Copy views for testing/debugging (can be removed in prod if not needed)
COPY app/src/views ./dist/views

# Generate Prisma client and compile TypeScript
RUN npx prisma generate --schema=./src/prisma/schema.prisma

# Copy scripts and entrypoint
ADD tools /tmp/tools
RUN chmod +x /tmp/tools/entrypoint.sh

# Create data directory
RUN mkdir -p /data

# If prod only build the app and remove dev dependencies
RUN  chown -R node:node /app /data

# Expose port prod
EXPOSE 3000

# Entrypoint + CMD prod
ENTRYPOINT ["/tmp/tools/entrypoint.sh"]


# ----------------------------
#        DEV STAGE
# ----------------------------
FROM node:20-bookworm AS dev

# Prevent interactive prompts during package installation
ARG DEBIAN_FRONTEND=noninteractive

WORKDIR /app

# Install SQLite and tools for dev
RUN apt-get update && apt-get install -y sqlite3 libsqlite3-dev curl gosu \
    && apt-get clean && rm -rf /var/lib/apt/lists/*

# Copy package.json / package-lock.json
COPY app/package*.json ./

# Install all dependencies for dev
RUN npm install

# Copy all source code
COPY app .

# Generate Prisma client for dev
RUN npx prisma generate --schema=src/prisma/schema.prisma

# Copy scripts and entrypoint
ADD tools /tmp/tools
RUN chmod +x /tmp/tools/entrypoint.sh

# Create data directory
RUN mkdir -p /data

# Expose port dev
EXPOSE 3000

# Entrypoint + hot reload with tsx
ENTRYPOINT ["/tmp/tools/entrypoint.sh"]
