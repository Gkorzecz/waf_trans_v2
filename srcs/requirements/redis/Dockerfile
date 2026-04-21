# From redis bookworm
FROM redis:8.2.3-bookworm

ARG DEBIAN_FRONTEND=noninteractive

# Install gosu, nano, procps and clean up
RUN apt-get update \
    && apt-get install -y --no-install-recommends \
    gosu \
    nano \
    procps \
    && apt-get clean \
    && rm -rf /var/lib/apt/lists/*

# Create redis directory
RUN mkdir -p /etc/redis

# Copy custom redis configuration file
ADD ./conf /etc/redis

# Give ownership to redis user for conf file
RUN chown redis:redis /etc/redis/redis.conf

# Add tools directory into tmp
ADD ./tools /tmp/tools

# Give execution permission to file
RUN chmod +x /tmp/tools/entrypoint.sh

# Expose redis port
EXPOSE 6379

ENTRYPOINT ["/tmp/tools/entrypoint.sh"]

CMD ["redis-server", "/etc/redis/redis.conf"]