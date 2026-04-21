#!/bin/sh

set -e

# Create required directories every time the container starts.
mkdir -p /var/log/nginx /var/lib/nginx /run/nginx /etc/nginx/sites-enabled

if [ "$MODE" = "prod" ]; then
    # In production mode, make nginx runtime directories owned by www-data.
    chown -R www-data:www-data /var/log/nginx \
                               /var/lib/nginx \
                               /run/nginx

    # Lock down certificate permissions.
    chown www-data:www-data /etc/ssl/certs/localhost.crt \
                            /etc/ssl/certs/localhost.key
    chmod 644 /etc/ssl/certs/localhost.crt
    chmod 600 /etc/ssl/certs/localhost.key
fi

# Render nginx vhost from template with FRONTEND_PORT.
envsubst '${FRONTEND_PORT}' < /tmp/default.conf.template > /etc/nginx/sites-enabled/default

# Validate config before starting.
nginx -t

# Start nginx in foreground.
if [ "$MODE" = "prod" ]; then
    exec gosu www-data nginx -g 'daemon off;'
else
    exec nginx -g 'daemon off;'
fi