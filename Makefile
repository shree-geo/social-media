.DEFAULT_GOAL := help
SHELL := /bin/bash

COMPOSE := docker compose -f docker-compose.yml -f docker-compose.dev.yml
BACKEND := $(COMPOSE) exec backend

.PHONY: help env up start stop down reset ps logs logs-backend logs-worker logs-migrate \
	restart restart-workers build shell-backend shell-db migrate migrate-down revision seed \
	admin-password demo-inbox test test-int lint format typecheck fe-lint fe-build check url

help: ## Show this list
	@grep -E '^[a-zA-Z_-]+:.*?## ' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-16s\033[0m %s\n", $$1, $$2}'

env: ## Create .env from .env.example if missing (then fill in secrets)
	@test -f .env && echo ".env already exists" || (cp .env.example .env && echo "Created .env. Set JWT_SECRET, ENCRYPTION_KEYS and the DB passwords before 'make up'.")

# --- Run the stack (dev) ---------------------------------------------------
up: ## Build and start everything in the background
	$(COMPOSE) up --build -d

start: ## Start already-built containers
	$(COMPOSE) start

stop: ## Stop containers (keeps data)
	$(COMPOSE) stop

down: ## Remove containers (keeps data volumes)
	$(COMPOSE) down

reset: ## DELETE all local data volumes and containers (asks first)
	@read -p "This deletes the local database and files. Type 'yes' to continue: " a; \
	[ "$$a" = "yes" ] && $(COMPOSE) down -v || echo "Cancelled."

ps: ## Show container status
	$(COMPOSE) ps

build: ## Rebuild images without starting
	$(COMPOSE) build

restart: ## Restart all containers
	$(COMPOSE) restart

restart-workers: ## Restart Celery worker and beat (needed after task changes)
	$(COMPOSE) restart worker beat

url: ## Print the app URLs from .env
	@p=$$(grep -E '^HTTP_PORT=' .env | cut -d= -f2); m=$$(grep -E '^DEV_MAILPIT_PORT=' .env | cut -d= -f2); \
	echo "App:        http://localhost:$$p"; echo "Admin:      http://localhost:$$p/admin/login"; echo "Mailpit:    http://localhost:$$m"

# --- Logs and shells -------------------------------------------------------
logs: ## Follow logs of all services
	$(COMPOSE) logs -f --tail=100

logs-backend: ## Follow backend logs
	$(COMPOSE) logs -f --tail=100 backend

logs-worker: ## Follow worker logs
	$(COMPOSE) logs -f --tail=100 worker

logs-migrate: ## Show migrate/seed output (first-run admin password is here)
	$(COMPOSE) logs migrate

admin-password: logs-migrate ## Alias: show the bootstrap admin temporary password

shell-backend: ## Open a shell in the backend container
	$(BACKEND) bash

shell-db: ## Open psql as the owner role
	$(COMPOSE) exec postgres sh -c 'psql -U "$$POSTGRES_USER" -d "$$POSTGRES_DB"'

# --- Database --------------------------------------------------------------
migrate: ## Apply database migrations
	$(BACKEND) alembic upgrade head

migrate-down: ## Roll back one migration
	$(BACKEND) alembic downgrade -1

revision: ## Create a migration: make revision m="short description"
	@test -n "$(m)" || (echo 'Usage: make revision m="short description"'; exit 1)
	$(BACKEND) alembic revision -m "$(m)"

seed: ## Seed permissions, roles and bootstrap admin
	$(BACKEND) python -m app.cli seed

demo-inbox: ## Fill an inbox with demo chats: make demo-inbox email=owner@example.com
	@test -n "$(email)" || (echo 'Usage: make demo-inbox email=<owner-email>'; exit 1)
	$(BACKEND) python -m app.cli demo-inbox $(email)

# --- Checks ----------------------------------------------------------------
test: ## Backend unit tests
	cd backend && uv run pytest

test-int: ## Backend integration tests (needs dev Postgres; drops/creates <db>_test)
	cd backend && uv run pytest -m integration

lint: ## Backend lint
	cd backend && uv run ruff check . && uv run ruff format --check .

format: ## Auto-format backend code
	cd backend && uv run ruff format .

typecheck: ## Backend type check
	cd backend && uv run mypy app

fe-lint: ## Frontend lint
	cd frontend && npm run lint

fe-build: ## Frontend production build
	cd frontend && npm run build

check: lint typecheck test fe-lint ## Run the fast checks (not integration or build)
