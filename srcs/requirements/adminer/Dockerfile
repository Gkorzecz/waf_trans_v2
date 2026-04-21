# From debian bullseye
FROM debian:bullseye

ARG DEBIAN_FRONTEND=noninteractive

# Make update, install, php, wget, nano 
RUN	apt-get update \
		&& apt-get install -y --no-install-recommends \
		php7.4 \
    php7.4-cli \
    php7.4-sqlite3 \
    php7.4-mbstring \
    php7.4-common \
		# wget \
		# procps \
		nano \
		&& apt-get clean \
		&& rm -rf /var/lib/apt/lists/*

# Create data directory
RUN mkdir -p /data

# Copy adminer.php, adminer.css, logo.png to /var/www/html
COPY	./tools/adminer.php ./tools/adminer.css ./tools/logo.png /var/www/html/

RUN	cd /var/www/html \
		&& rm -rf index.html \
    && mv adminer.php index.php \
    && chown -R www-data:www-data /var/www/html/ \
    && chmod 755 /var/www/html/adminer.css /var/www/html/logo.png /var/www/html/index.php

# Expose port
EXPOSE	8081

CMD [ "php", "-S", "0.0.0.0:8081", "-t", "/var/www/html" ]
