#!/bin/sh

set -e

INIT_MARK="/data/.initialized"

if [ -n "$REDIS_PASSWORD" ]; then
  sed -i "s|^# requirepass .*$|requirepass $REDIS_PASSWORD|" /etc/redis/redis.conf;
fi

if [ ! -f "$INIT_MARK" ]; then
    echo "[INFO] Redis not initialized, running setup..."
    touch "$INIT_MARK"
else
    echo "[INFO] Redis already initialized, skipping setup."
fi

echo "[INFO] Starting redis with command: $*"

if [ "$MODE" = "prod" ]; then
    exec gosu redis "$@"
else
    exec "$@"
fi
