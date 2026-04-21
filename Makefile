MAKEFLAGS += --no-print-directory

ENV_FILE = srcs/.env

ifneq (,$(shell test -f ${ENV_FILE} && echo OK))
$(shell sed -i 's|^PWD=.*|PWD=$(shell pwd)|' ${ENV_FILE})
include ${ENV_FILE}
export $(shell sed -n 's/^\([^#=]\+\)=.*/\1/p' ${ENV_FILE})
else
$(error 🚨 ${ENV_FILE} not found.)
endif


all: prod

dev:
	@sed -i 's|^MODE=.*|MODE=dev|' ${ENV_FILE}
	@sed -i 's|^PROFIL=.*|PROFIL=bonus|' ${ENV_FILE}
	@sed -i 's|^FRONTEND_PORT=.*|FRONTEND_PORT=5173|' ${ENV_FILE}
	@$(MAKE) up

prod:
	@sed -i 's|^MODE=.*|MODE=prod|' ${ENV_FILE}
	@$(MAKE) up


config:
    # Validate and view final docker-compose config
	@docker compose -f ${COMPOSE_FILE_PATH} --profile ${PROFIL} config

_volumes-dir:
    # Create main data folder if it doesn't exist
	@mkdir -p /home/${LOGIN}/data
    # Create frontend folder not needed for now
# 	@mkdir -p /home/${LOGIN}/data/frontend
    # Create backend volume folder
	@mkdir -p /home/${LOGIN}/data/backend
    # Create redis volume folder
	@mkdir -p /home/${LOGIN}/data/redis

up: _volumes-dir
    # Start all containers default/bonus in detached mode
	@docker compose -f ${COMPOSE_FILE_PATH} --profile ${PROFIL} up --build -d
    # Remove dangling images
	@docker image prune -af

down:
    # Stop and remove containers, network
	@docker compose -f ${COMPOSE_FILE_PATH} --profile ${PROFIL} down

start:
    # Start existing stopped containers
	@docker compose -f ${COMPOSE_FILE_PATH} --profile ${PROFIL} start

stop:
    # Stop running containers without removing them
	@docker compose -f ${COMPOSE_FILE_PATH} --profile ${PROFIL} stop

clean:
	@$(MAKE) down

fclean: clean
    # Remove containers, volumes, and images
	@docker compose -f ${COMPOSE_FILE_PATH} --profile ${PROFIL} down --volumes --rmi all
    # Remove all data in the main data folder using a temporary debian container
	@docker run --rm -v /home/${LOGIN}/data:/data debian:bookworm-slim bash -c "rm -rf /data/*" 2>/dev/null || true
    # Force remove all unused builders
	@docker builder prune --all --force
    # Another force system-wide cleanup to ensure everything is removed
	@docker system prune --all --force --volumes
    # Remove all local data folders
	@rm -rf /home/${LOGIN}/data
    # Restore PROFIL .env variable
	@sed -i 's|^PROFIL=.*|PROFIL=default|' ${ENV_FILE}
	@sed -i 's|^FRONTEND_PORT=.*|FRONTEND_PORT=3000|' ${ENV_FILE}

re:
	@$(MAKE) fclean
	@$(MAKE) all

.PHONY: all prod dev _volumes-dir bonus config build up down start stop clean fclean re
