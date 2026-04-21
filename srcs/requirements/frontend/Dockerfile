# ----------------------------
#        BASE STAGE
# ----------------------------
FROM node:20-bookworm AS base

# Prevent interactive prompts during package installation
ARG DEBIAN_FRONTEND=noninteractive

# Install necessary packages for both build and prod stages
RUN apt-get update && apt-get install -y procps curl gosu \
    && apt-get clean && rm -rf /var/lib/apt/lists/*

# Set working directory
WORKDIR  /app

# Copy package.json + package-lock.json first
COPY  app/package*.json ./


# ----------------------------
#        DEV STAGE
# ----------------------------
FROM base AS dev

# Install dependencies for development
RUN npm install

# Copy all source code
COPY app .

# Port 5173 for development

CMD ["npm", "run", "dev"]


# ----------------------------
#        BUILD STAGE
# ----------------------------
FROM base AS build

ARG VITE_42_CLIENT_ID=""
ARG VITE_42_REDIRECT_URI=""

# Install dependencies for production
RUN npm ci

# Copy all source code
COPY app .

# Set environment variables for the build
RUN echo "VITE_42_CLIENT_ID=${VITE_42_CLIENT_ID}" > /app/.env
RUN echo "VITE_42_REDIRECT_URI=${VITE_42_REDIRECT_URI}" >> /app/.env

# Build the application
RUN npm run build

# Clean up dev dependencies and cache to reduce image size
RUN npm prune --production

# Remove the .env file after the build to avoid exposing sensitive information in the final image
RUN rm -f /app/.env


# ----------------------------
#        PROD STAGE
# ----------------------------
FROM node:20-bookworm AS prod

# Set working directory
WORKDIR /app

# Copy only the necessary files for production
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/server.js ./server.js
COPY --from=build /app/package.json ./package.json

# Port 3000 for development

# Start the application
CMD ["node", "server.js"]