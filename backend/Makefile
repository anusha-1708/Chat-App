# ================================
# Chatify Backend — Makefile
# ================================

PORTS        ?= 5432 6379
PORT_SERVICES ?= postgresql redis redis-server

# ─── Start ────────────────────────────────────────────────────────────────────

start:
	@if [ ! -d "node_modules" ]; then \
		echo "🔧 Installing dependencies..."; \
		npm install; \
	fi
	docker compose down
	@$(MAKE) kill-ports
	@echo "🚀 Starting Docker containers..."
	docker compose up -d
	@echo "⏳ Waiting for PostgreSQL to be ready..."
	@until docker exec chat-postgres pg_isready -U postgres > /dev/null 2>&1; do \
		echo "  ...still waiting"; \
		sleep 2; \
	done
	@echo "✅ PostgreSQL is ready."
	@echo "⏳ Waiting for Redis to be ready..."
	@until docker exec chat-redis redis-cli ping > /dev/null 2>&1; do \
		echo "  ...still waiting"; \
		sleep 2; \
	done
	@echo "✅ Redis is ready."
	@echo "🔄 Running migrations..."
	npm run db:migrate:prod
	@echo "🔄 Generating Prisma client..."
	npm run db:generate
	@echo "🚀 Starting NestJS server..."
	npm run start:dev

# ─── Stop ─────────────────────────────────────────────────────────────────────

stop:
	@echo "🛑 Stopping NestJS server..."
	@lsof -ti:3000 | xargs -r kill -9 2>/dev/null || true
	@echo "🐳 Stopping Docker containers..."
	docker compose down
	@echo "✅ All services stopped."

# ─── Restart ──────────────────────────────────────────────────────────────────

restart:
	@lsof -ti:3000 | xargs -r kill -9 2>/dev/null || true
	docker compose down
	$(MAKE) start

# ─── Dev (containers already running) ─────────────────────────────────────────

dev:
	npm run start:dev

build:
	npm run build

# ─── Docker ───────────────────────────────────────────────────────────────────

docker-up:
	docker compose up -d

docker-down:
	docker compose down

docker-logs:
	docker compose logs -f

docker-reset:
	docker compose down -v

docker-db-view:
	docker exec chat-postgres psql -U postgres -c "\l"

# ─── Ports ────────────────────────────────────────────────────────────────────

kill-ports:
	@echo "🛑 Freeing ports: $(PORTS)"
	@ports_in_use=""; \
	for port in $(PORTS); do \
		if [ "$$(lsof -tiTCP:$$port -sTCP:LISTEN 2>/dev/null | wc -l | tr -d ' ')" != "0" ]; then \
			ports_in_use="$$ports_in_use $$port"; \
		fi; \
	done; \
	if [ -z "$$ports_in_use" ]; then \
		echo "✅ All ports are already free."; \
		exit 0; \
	else \
		echo "📋 Ports in use:$$ports_in_use"; \
	fi
	@if command -v systemctl >/dev/null 2>&1; then \
		for service in $(PORT_SERVICES); do \
			if systemctl list-unit-files "$$service.service" --no-legend 2>/dev/null | grep -q .; then \
				if systemctl is-active "$$service.service" >/dev/null 2>&1; then \
					echo "  Stopping local service $$service..."; \
					sudo systemctl stop "$$service.service" >/dev/null 2>&1 || true; \
				fi; \
			fi; \
		done; \
	fi
	@for port in $(PORTS); do \
		pids="$$(lsof -tiTCP:$$port -sTCP:LISTEN 2>/dev/null || true)"; \
		if [ -n "$$pids" ]; then \
			echo "  Killing process(es) on port $$port: $$pids"; \
			kill -9 $$pids 2>/dev/null || sudo kill -9 $$pids 2>/dev/null || true; \
		fi; \
	done
	@echo "✅ All ports freed."

# ─── Prisma ───────────────────────────────────────────────────────────────────

db-generate:
	npm run db:generate

db-migrate:
	npm run db:migrate

db-migrate-prod:
	npm run db:migrate:prod

db-push:
	npm run db:push

db-reset:
	npm run db:reset

db-seed:
	npm run db:seed

db-studio:
	npm run db:studio

# ─── Lint & Format ────────────────────────────────────────────────────────────

lint:
	npm run lint

format:
	npm run format

# ─── Test ─────────────────────────────────────────────────────────────────────

test:
	npm run test

test-watch:
	npm run test:watch

test-cov:
	npm run test:cov

test-e2e:
	npm run test:e2e
