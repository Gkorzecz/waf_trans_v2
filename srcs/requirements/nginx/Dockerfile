# ----------------------------
#        CERTS STAGE
# ----------------------------
# This stage generates a self-signed certificate for local HTTPS.
FROM debian:bookworm-slim AS certs

ARG DEBIAN_FRONTEND=noninteractive

RUN apt-get update && apt-get install -y openssl \
    # Generate a random passphrase used temporarily to protect the private key.
    && cd /tmp \
    && openssl rand -base64 48 > passphrase.txt \
    # Generate encrypted RSA private key.
    && openssl genrsa -aes128 -passout file:passphrase.txt -out server.key 2048 \
    # Generate certificate signing request with localhost SANs.
    && openssl req -new -passin file:passphrase.txt -key server.key -out server.csr \
        -subj "/C=FR/O=42school/OU=ft_transcendence project/CN=localhost" \
        -addext "subjectAltName=DNS:localhost,IP:127.0.0.1" \
    # Remove passphrase from final key so nginx can start automatically.
    && cp server.key server.key.org \
    && openssl rsa -in server.key.org -passin file:passphrase.txt -out server.key \
    # Self-sign the certificate for a very long duration for local dev.
    && openssl x509 -req -days 36500 -in server.csr -signkey server.key -out server.crt \
    && mkdir -p /output \
    && mv server.key server.crt /output \
    && chmod 600 /output/*

# ----------------------------
#         BASE STAGE
# ----------------------------
# Main runtime image with nginx + ModSecurity + CRS.
FROM debian:bookworm

ARG DEBIAN_FRONTEND=noninteractive

RUN apt-get update && apt-get install -y \
    nano \
    nginx \
    # Nginx connector for ModSecurity
    libnginx-mod-http-modsecurity \
    # ModSecurity engine
    libmodsecurity3 \
    # OWASP Core Rule Set
    modsecurity-crs \
    procps \
    gosu \
    gettext-base \
    curl \
    ca-certificates \
    gnupg \
    build-essential \
    && apt-get clean \
    && rm -rf /var/lib/apt/lists/*

# Make sure runtime directories exist.
RUN mkdir -p /var/log/nginx /var/lib/nginx /run/nginx /etc/nginx/modsecurity

# Force nginx PID file to a writable runtime location.
RUN sed -i 's/^#*pid .*/pid \/run\/nginx\/nginx.pid;/' /etc/nginx/nginx.conf

# Copy generated local TLS certificate and key.
COPY --from=certs /output/server.crt /etc/ssl/certs/localhost.crt
COPY --from=certs /output/server.key /etc/ssl/certs/localhost.key

# Copy nginx global config and templated virtual host.
COPY conf/nginx.conf /etc/nginx/nginx.conf
COPY conf/default.conf.template /tmp/default.conf.template

# Copy ModSecurity and CRS integration files.
COPY conf/modsecurity/main.conf /etc/nginx/modsecurity/main.conf
COPY conf/modsecurity/modsecurity.conf /etc/nginx/modsecurity/modsecurity.conf
COPY conf/modsecurity/crs-setup.conf /etc/nginx/modsecurity/crs-setup.conf
COPY conf/modsecurity/modsecurity-exclusions.conf /etc/nginx/modsecurity/modsecurity-exclusions.conf

# Copy startup script.
ADD tools /tmp/tools
RUN chmod +x /tmp/tools/entrypoint.sh

# Expose only HTTPS.
EXPOSE 443

ENTRYPOINT ["/tmp/tools/entrypoint.sh"]