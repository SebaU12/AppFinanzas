.PHONY: help up down build prod logs seed demo test \
        dev dev-backend dev-frontend \
        db-reset db-reset-soft db-fresh migrate psql

# Variables
BACKEND_CONTAINER := finanzas-backend
DB_CONTAINER      := finanzas-db
DB_USER           := finanzas_user
DB_NAME           := finanzas
VENV              := .venv/bin/python

# ─── Ayuda ────────────────────────────────────────────────────────────────────

help:
	@echo ""
	@echo "  Flujo Docker (todo en contenedores)"
	@echo "  ─────────────────────────────────────"
	@echo "  make up          Levantar db + backend + frontend (desarrollo)"
	@echo "  make prod        Levantar en modo producción con Nginx (:8765)"
	@echo "  make down        Parar todos los servicios"
	@echo "  make build       Reconstruir contenedores (tras cambiar deps)"
	@echo "  make logs        Ver logs del backend en tiempo real"
	@echo ""
	@echo "  Flujo dev (PostgreSQL en Docker, resto local)"
	@echo "  ─────────────────────────────────────────────"
	@echo "  make dev         Levantar DB + instalar deps + correr backend y frontend"
	@echo "  make dev-backend Correr solo el backend local (requiere DB activa)"
	@echo "  make dev-frontend Correr solo el frontend local"
	@echo ""
	@echo "  Base de datos"
	@echo "  ─────────────"
	@echo "  make seed        Cargar categorías seed"
	@echo "  make demo        Cargar datos ficticios de desarrollo"
	@echo "  make migrate     Aplicar migraciones Alembic"
	@echo "  make psql        Shell psql en la DB"
	@echo "  make db-reset    Borrar todos los datos (conserva categorías)"
	@echo "  make db-reset-soft  Borrar datos (conserva categorías y participantes)"
	@echo "  make db-fresh    Reset completo: bajar, borrar volumen, subir, migrar y seedear"
	@echo ""
	@echo "  Tests"
	@echo "  ─────"
	@echo "  make test        Correr todos los tests de backend"
	@echo ""

# ─── Flujo Docker ─────────────────────────────────────────────────────────────

up:
	docker-compose up

down:
	docker-compose down

build:
	docker-compose up --build

prod:
	docker-compose -f docker-compose.prod.yml up -d

logs:
	docker-compose logs -f backend

# ─── Flujo dev ────────────────────────────────────────────────────────────────

dev:
	@echo "→ Levantando PostgreSQL..."
	docker-compose up -d db
	@echo "→ Instalando dependencias de backend..."
	python3 -m venv .venv 2>/dev/null || true
	.venv/bin/pip install -q -r backend/requirements.txt
	@echo "→ Instalando dependencias de frontend..."
	cd frontend && npm install --silent
	@echo "→ Listo. Abre dos terminales y corre:"
	@echo "    make dev-backend"
	@echo "    make dev-frontend"

dev-backend:
	cd backend && ../.venv/bin/python -m uvicorn app.main:app --reload

dev-frontend:
	cd frontend && npm run dev

# ─── Base de datos ────────────────────────────────────────────────────────────

seed:
	docker exec -it $(BACKEND_CONTAINER) bash -c "cd /app && python -m seeds.categories_seed"

demo:
	docker exec -it $(BACKEND_CONTAINER) bash -c "cd /app && python -m seeds.demo_seed"

migrate:
	docker exec -it $(BACKEND_CONTAINER) bash -c "alembic upgrade head"

psql:
	docker exec -it $(DB_CONTAINER) psql -U $(DB_USER) -d $(DB_NAME)

# Borra todos los datos transaccionales; conserva categorías
db-reset:
	@echo "⚠  Esto borrará TODOS los datos (excepto categorías). Continuar? [Ctrl+C para cancelar]"
	@read _
	docker exec -i $(DB_CONTAINER) psql -U $(DB_USER) -d $(DB_NAME) -c "\
		DELETE FROM reimbursement_details; \
		DELETE FROM monthly_reimbursements; \
		DELETE FROM accounts_payable; \
		DELETE FROM accounts_receivable; \
		DELETE FROM card_installments; \
		DELETE FROM expected_purchases; \
		DELETE FROM transfers; \
		DELETE FROM transactions; \
		DELETE FROM monthly_budgets; \
		DELETE FROM credit_cards; \
		DELETE FROM debit_cards; \
		DELETE FROM savings_cards; \
		DELETE FROM exchange_rates; \
		DELETE FROM participants;"
	@echo "✓ DB reseteada (categorías conservadas)"

# Borra datos transaccionales; conserva categorías Y participantes
db-reset-soft:
	@echo "⚠  Esto borrará datos transaccionales (conserva categorías y participantes). Continuar? [Ctrl+C para cancelar]"
	@read _
	docker exec -i $(DB_CONTAINER) psql -U $(DB_USER) -d $(DB_NAME) -c "\
		DELETE FROM reimbursement_details; \
		DELETE FROM monthly_reimbursements; \
		DELETE FROM accounts_payable; \
		DELETE FROM accounts_receivable; \
		DELETE FROM card_installments; \
		DELETE FROM expected_purchases; \
		DELETE FROM transfers; \
		DELETE FROM transactions; \
		DELETE FROM monthly_budgets; \
		DELETE FROM credit_cards; \
		DELETE FROM debit_cards; \
		DELETE FROM savings_cards; \
		DELETE FROM exchange_rates;"
	@echo "✓ DB reseteada (categorías y participantes conservados)"

# Reset total: baja contenedores, borra volumen de datos, levanta todo de cero
db-fresh:
	@echo "⚠  Esto DESTRUIRÁ todos los datos incluyendo categorías. Continuar? [Ctrl+C para cancelar]"
	@read _
	docker-compose down
	sudo rm -rf ./data/postgres
	docker-compose up -d db
	@echo "→ Esperando que PostgreSQL arranque..."
	@sleep 5
	docker-compose up -d backend
	@sleep 3
	$(MAKE) migrate
	$(MAKE) seed
	$(MAKE) demo
	@echo "✓ DB fresca con migraciones, categorías y datos demo cargados"

# ─── Tests ────────────────────────────────────────────────────────────────────

test:
	cd backend && ../.venv/bin/python -m pytest -v
