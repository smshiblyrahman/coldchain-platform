# Local infrastructure

This directory documents infrastructure used by ColdChain Ops Console.

Root `docker-compose.yml` remains source of truth for local deployment. It starts all required services with one command:

```bash
docker compose up --build
```

## Services

| Service | Purpose | Internal address | Host address |
|---|---|---|---|
| `postgres` | Durable booking and fleet data | `postgres:5432` | `localhost:5433` |
| `redis` | Idempotency response storage | `redis:6379` | `localhost:6380` |
| `ollama` | Local rescue narration | `ollama:11434` | `localhost:11435` |
| `backend` | NestJS API | `backend:5000` | `localhost:5001` |
| `frontend` | Next.js operations console | `frontend:3000` | `localhost:3000` |

## Startup order

PostgreSQL health must pass before backend startup. Redis must be running before backend startup. Backend performs Prisma schema synchronization and seed initialization before starting the API. Frontend uses the backend service name inside the Compose network.

## Verification

```bash
curl http://localhost:5001/health
curl http://localhost:5001/trucks
curl http://localhost:3000/api/trucks
curl http://localhost:5001/docs
```

Expected results:

* `/health` returns `{ "ok": true }`.
* `/trucks` returns seeded truck records.
* `/api/trucks` returns the same records through the frontend proxy.
* `/docs` returns Swagger UI.

## Reset local infrastructure

Use this only when you need a clean local database and model volume:

```bash
docker compose down -v --remove-orphans
docker compose up --build
```

The volume reset removes local PostgreSQL and Ollama data. Do not use it when preserving local demo state matters.
