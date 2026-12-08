# Finanzas — Sistema de finanzas personales compartidas

Sistema full-stack para control financiero de una pareja/hogar. Registra gastos e ingresos, gestiona tarjetas de crédito en cuotas, calcula reembolsos entre participantes, simula compras futuras y genera estados contables.

**Principio central:** un gasto ocurre cuando se consume, no cuando se paga. Este principio rige el impacto en presupuesto, las cuotas de tarjeta y la generación de estados de cuenta.

Opera 100% de forma local — sin dependencias de servicios externos.

## Funcionalidades

- Registro de ingresos y gastos con categorización detallada
- Presupuesto mensual por categoría (planificado vs ejecutado)
- Tarjetas de crédito con generación automática de cuotas en meses futuros
- Tarjetas de débito y cuentas de ahorro
- Cálculo de reembolsos entre participantes (porcentajes configurables)
- Simulación de compras futuras y su impacto en presupuesto y flujo de caja
- Importación de transacciones desde CSV (Google Forms)
- Estados contables: Estado de Resultados, Flujo de Caja, Balance General
- Tipos de cambio PEN/USD

## Stack

| Capa | Tecnología |
|---|---|
| Backend | Python 3, FastAPI, SQLAlchemy, Pydantic |
| Base de datos | PostgreSQL 16 |
| Migraciones | Alembic |
| Frontend | React 18, Vite, Recharts, React Router v6 |
| Infraestructura | Docker, Docker Compose |
| Tests | Pytest (SQLite in-memory, sin DB requerida) |

## Inicio rápido

```bash
cp .env.example .env

# Todo en Docker
make up          # levanta db + backend + frontend
make seed        # cargar categorías (primera vez)

# O dev local (PostgreSQL en Docker, resto local)
make dev         # instala deps y da instrucciones
make dev-backend # terminal 1
make dev-frontend # terminal 2
```

Ver todas las opciones disponibles:

```bash
make help
```

Servicios disponibles:
- Frontend: http://localhost:5173
- Backend API: http://localhost:8000
- Docs interactivos: http://localhost:8000/docs
- PostgreSQL: localhost:5432

## Estructura del proyecto

```
finanzas/
├── backend/
│   ├── app/
│   │   ├── main.py        # App FastAPI, routers, middlewares
│   │   └── database.py    # Engine, SessionLocal, Base, get_db
│   ├── models/            # ORM SQLAlchemy (un archivo por entidad)
│   ├── schemas/           # Pydantic (request/response por módulo)
│   ├── services/          # Lógica de negocio
│   ├── routers/           # Handlers HTTP
│   ├── tests/             # pytest con SQLite in-memory
│   ├── seeds/             # Categorías iniciales
│   └── alembic/           # Migraciones
├── frontend/
│   └── src/
│       ├── pages/         # Una página por módulo
│       ├── components/    # Layout, Sidebar
│       ├── services/      # Cliente HTTP (api.js)
│       └── utils/         # Formateadores
├── docker-compose.yml
└── .env.example
```

## Módulos de dominio

| Módulo | Descripción |
|---|---|
| Participants | Personas del hogar con % de reembolso |
| Categories | Tipos de ingreso/gasto; controla acceso a crédito y exclusión de reembolsos |
| Monthly Budget | Límites de gasto por categoría/mes |
| Transactions | Movimientos reales con método de pago |
| Credit Cards | Tarjetas con días de cierre/pago |
| Card Installments | Cuotas generadas automáticamente desde transacciones a crédito |
| Debit Cards | Tarjetas de débito |
| Savings Cards | Cuentas y tarjetas de ahorro |
| Accounts Payable / Receivable | Obligaciones e derechos futuros |
| Reimbursements | Liquidación mensual de gastos compartidos |
| Expected Purchases | Simulación de compras futuras sin crear transacciones reales |
| Accounting Statements | Estado de Resultados, Balance General, Flujo de Caja |
| Exchange Rates | Tipos de cambio PEN/USD |
| Transfers | Movimientos entre cuentas propias |
| CSV Ingestion | Importación desde Google Forms (Pandas) |

## Pantallas

| Ruta | Descripción |
|---|---|
| `/` | Dashboard — resumen del mes con gráficos |
| `/budget` | Presupuesto mensual planificado vs ejecutado |
| `/transactions` | Registro y listado de transacciones |
| `/reimbursements` | Reembolsos entre participantes |
| `/credit-cards` | Tarjetas de crédito y cuotas |
| `/debit-cards` | Tarjetas de débito |
| `/savings-cards` | Cuentas de ahorro |
| `/simulation` | Simulación de compras futuras |
| `/settings` | Participantes, categorías, tipos de cambio |

## Comandos frecuentes

| Comando | Descripción |
|---|---|
| `make up` | Levantar todo en Docker |
| `make build` | Reconstruir contenedores (tras cambiar deps) |
| `make down` | Parar servicios |
| `make logs` | Ver logs del backend |
| `make seed` | Cargar categorías seed |
| `make migrate` | Aplicar migraciones Alembic |
| `make test` | Correr todos los tests |
| `make psql` | Shell psql en la DB |
| `make db-reset` | Borrar datos (conserva categorías) |
| `make db-reset-soft` | Borrar datos (conserva categorías y participantes) |
| `make db-fresh` | Reset total: bajar, borrar volumen, levantar, migrar y seedear |

## Variables de entorno

| Variable | Propósito |
|---|---|
| `DATABASE_URL` | Cadena de conexión PostgreSQL. En Docker: `postgresql+psycopg2://finanzas_user:finanzas_pass_123@db:5432/finanzas`. En local: reemplazar `@db` por `@localhost`. |
| `VITE_API_BASE_URL` | URL del backend desde el browser. Default: `http://localhost:8000` |

## Tests

Los tests usan SQLite in-memory — no requieren PostgreSQL ni contenedores activos.

```bash
make test

# O directamente:
cd backend && ../.venv/bin/python -m pytest tests/test_transaction.py -v
```

## Licencia

MIT
