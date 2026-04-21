#!/bin/sh

set -e

# 1. Ensure necessary directories exist
mkdir -p "$SQLITE_PATH"

# 2. Ensure uploads directory exists
mkdir -p "$UPLOADS_PATH"

# 3. Copy default images to uploads directory if they don't exist
cp -r /app/src/img/* "$UPLOADS_PATH/" || true

# 4. If the DB file does not exist in the volume, run migrations to create it
if [ ! -f "$SQLITE_PATH/app.db" ]; then
    if [ "$MODE" = "prod" ]; then
        npx prisma migrate deploy --schema=/app/src/prisma/schema.prisma > /dev/null 2>&1
    else
        echo "Database not found. Running migrations to create it..."
        npx prisma migrate dev --schema=/app/src/prisma/schema.prisma --name dev-init # --skip-seed --skip-generate
        # for insensitive search to work, modify SQL file (ex. "content" TEXT NOT NULL COLLATE NOCASE, and others) after migration is generated, then reset to apply changes
        npx prisma migrate reset --schema=/app/src/prisma/schema.prisma --force
    fi
else
    if [ "$MODE" = "dev" ]; then
        echo "Database found. Skipping migrations."
    fi
fi

# 5. Start the server
# echo "Starting $MODE server..."
if [ "$MODE" = "prod" ]; then
    # set ownership of data directories
    chown -R node:node "$SQLITE_PATH" "$UPLOADS_PATH"
    # start with gosu node to run as non-root user
    exec gosu node npm run start --silent;
else
    exec npm run dev;
fi