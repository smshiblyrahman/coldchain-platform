# ColdChain Ops Console

Scenario based TypeScript backend assignment for RajTech BD.

ColdChain Ops Console manages refrigerated truck capacity, atomic cargo bookings, duplicate request protection, cooling failure rescue planning, and dispatcher approval conflicts.

## AI coding agent

**Claude Code**

Development history, commands, defects, fixes, verification evidence, and known limitations are recorded in [`git-log.md`](git-log.md).

## Assignment scope

This prototype focuses on core business logic.

Included:

* TypeScript frontend and backend
* PostgreSQL persistence
* Redis idempotency storage
* Ollama local AI narration
* Docker Compose startup
* Atomic multi truck booking allocation
* Deterministic rescue planning
* Optimistic locking for dispatcher approvals
* Swagger API documentation
* Responsive operations console

Not included by design:

* Authentication
* Production deployment infrastructure
* Production migration history
* External AI API keys

## Start the complete application

Requirements:

* Docker Desktop with Docker Compose
* Available host ports `3000`, `5001`, `5433`, `6380`, and `11435`

Run one command after cloning or pulling:

```bash
docker compose up --build
```

Docker Compose starts PostgreSQL, Redis, Ollama, the NestJS backend, and the Next.js frontend. Backend schema synchronization and seed data run automatically during backend startup.

First Ollama startup can take longer because Docker pulls `llama3.2:1b` locally.

## URLs

| Service | URL |
|---|---|
| Operations console | http://localhost:3000 |
| Backend API | http://localhost:5001 |
| Swagger UI | http://localhost:5001/docs |
| Health check | http://localhost:5001/health |
| Frontend API proxy | http://localhost:3000/api/trucks |
| PostgreSQL | `localhost:5433` |
| Redis | `localhost:6380` |
| Ollama | `localhost:11435` |

The external database, Redis, and Ollama ports are remapped to avoid common local service conflicts. Internal Compose addresses remain `postgres:5432`, `redis:6379`, and `ollama:11434`.

## Verify startup

Run these commands after containers start:

```bash
docker compose ps
curl http://localhost:5001/health
curl http://localhost:5001/trucks
curl http://localhost:3000/api/trucks
curl http://localhost:5001/docs
```

Expected results:

* Backend reports healthy in `docker compose ps`.
* `/health` returns `{"ok":true}`.
* `/trucks` returns seeded truck records.
* `/api/trucks` returns truck records through the frontend proxy.
* `/docs` returns Swagger UI.

## Core workflows

### 1. Atomic booking

`POST /bookings` allocates cargo across compatible trucks inside one PostgreSQL transaction.

The service locks candidate truck rows with `FOR UPDATE SKIP LOCKED`, creates all allocations, updates truck usage, and commits as one unit. If capacity is insufficient, the transaction rolls back without partial allocation or overselling.

Request:

```http
POST /bookings
Idempotency-Key: booking-demo-001
Content-Type: application/json
```

```json
{
  "shipmentId": "shipment-001",
  "tempZone": "FROZEN_MINUS20",
  "palletCount": 6
}
```

### 2. Idempotency

Every booking requires an `Idempotency-Key` header.

* Exact retries return the stored response.
* Same key with changed payload returns `409 IDEMPOTENCY_CONFLICT`.
* Concurrent identical requests recover the committed booking.
* JSON object key order does not change the request hash.
* Blank and overlong keys are rejected.

### 3. Cooling failure rescue planning

Create a disruption with `POST /disruptions`:

```json
{
  "truckId": "<seeded-truck-id>",
  "type": "COOLING_FAILURE"
}
```

The backend calculates rescue options with a deterministic pure solver. It filters temperature compatibility and spare capacity, scores route and ETA fit, and sorts options by descending score. Ollama adds advisory human readable narration only. AI output never decides ranking.

### 4. Dispatcher approval conflict

Approve an option with `POST /rescue-plans/:id/approve`:

```json
{
  "optionId": "<rescue-option-id>",
  "version": 0,
  "approvedBy": "dispatcher-1"
}
```

Two approvals using the same plan version produce exactly one `200 APPROVED` response. The losing request receives `409 STALE_VERSION`.

### 5. Demo reset

Reset database demo records and Redis idempotency data:

```bash
curl -X POST http://localhost:5001/admin/reset-demo
```

The reset restores seeded truck capacity and a distribution that supports rescue demonstrations.

## Operations console

Open http://localhost:3000 to use:

1. Dashboard overview and system status.
2. Capacity grid with truck usage and full ID copy controls.
3. Ten request booking concurrency demonstration.
4. Idempotency retry and payload conflict demonstration.
5. Cooling failure rescue workflow with ranked options and narration.
6. Simultaneous dispatcher approval demonstration.
7. Demo reset control.

## API reference

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/health` | Service health |
| `GET` | `/trucks` | List truck capacity |
| `POST` | `/bookings` | Create atomic cargo booking |
| `POST` | `/disruptions` | Trigger cooling disruption |
| `GET` | `/rescue-plans/:id` | Read rescue plan |
| `POST` | `/rescue-plans/:id/approve` | Approve one rescue option |
| `POST` | `/admin/reset-demo` | Reset demo state |
| `GET` | `/docs` | Swagger UI |

Full request and response schemas are available in Swagger at http://localhost:5001/docs.

## System architecture

```mermaid
flowchart TB
    User[Dispatcher in browser]
    Frontend[Next.js operations console]
    Proxy[Next.js API proxy]
    Backend[NestJS Fastify API]
    Booking[Booking service]
    Idempotency[Idempotency service]
    Rescue[Deterministic rescue solver]
    Narrator[Advisory rescue narrator]
    Approval[Optimistic approval service]
    Database[(PostgreSQL and Prisma)]
    Cache[(Redis idempotency store)]
    Ollama[Ollama llama3.2:1b]

    User --> Frontend
    Frontend --> Proxy
    Proxy --> Backend
    Backend --> Booking
    Backend --> Idempotency
    Backend --> Rescue
    Backend --> Narrator
    Backend --> Approval
    Booking --> Database
    Idempotency --> Cache
    Idempotency --> Database
    Rescue --> Database
    Approval --> Database
    Narrator --> Ollama
    Narrator -. advisory narration only .-> Rescue
```

### Request and data flow

1. Dispatcher uses the Next.js operations console.
2. Browser requests use the `/api/*` frontend proxy.
3. Proxy forwards requests to the NestJS API inside the Docker network.
4. Booking service validates input, locks compatible trucks, and writes booking allocations in one PostgreSQL transaction.
5. Idempotency service hashes canonical request data and stores replay responses in Redis. PostgreSQL unique constraints protect committed bookings.
6. Rescue solver reads fleet data and calculates deterministic ranked options. Ollama generates narration only.
7. Approval service updates rescue plans only when submitted version matches current version. One simultaneous dispatcher approval wins.

### Architecture guarantees

| Area | Guarantee | Implementation |
|---|---|---|
| Capacity | No overselling or partial allocation | PostgreSQL transaction with `FOR UPDATE SKIP LOCKED` |
| Retry safety | Exact retry replay and changed payload rejection | Redis response cache, canonical SHA256 body hash, database unique key |
| Rescue decisions | Same input produces same ranking | Pure deterministic rescue solver; AI stays outside ranking path |
| Approval conflict | One winner for same plan version | Atomic update using plan ID, version, and `PROPOSED` status |
| Service startup | Frontend starts after backend health | Docker Compose health check and dependency condition |

### Backend

* NestJS
* Fastify adapter
* TypeScript
* Prisma
* PostgreSQL
* Zod request validation
* Swagger

Important backend areas:

```text
backend/src/services/bookingService.ts
backend/src/services/rescueSolver.ts
backend/src/services/rescueNarrator.ts
backend/src/controllers/booking.controller.ts
backend/src/controllers/disruption.controller.ts
backend/src/controllers/admin.controller.ts
backend/src/lib/idempotency.ts
backend/prisma/schema.prisma
```

### Frontend

* Next.js App Router
* React
* TypeScript
* Responsive CSS operations dashboard
* Frontend proxy for backend API calls

Important frontend areas:

```text
frontend/src/app/
frontend/src/components/AppShell.tsx
frontend/src/components/
frontend/src/lib/
```

### Infrastructure

```text
docker-compose.yml
backend/Dockerfile
frontend/Dockerfile
infra/README.md
```

`docker-compose.yml` is the source of truth for local orchestration. `infra/README.md` documents service topology, startup order, health checks, and volume reset behavior.

## Development commands

Backend:

```bash
cd backend
npm install
npm run build
npm run db:migrate
npm run db:seed
npm start
```

Frontend:

```bash
cd frontend
npm install
npm run build
npm start
```

Docker build:

```bash
docker compose config
docker compose build
docker compose up -d
docker compose ps
```

Do not run `docker compose down -v` unless you want to delete local PostgreSQL and Ollama volumes.

## Verification evidence

The final local verification run passed:

```text
Atomic booking: 10 concurrent requests, 3 successful, 7 rejected, no overselling
Idempotency: original 201, exact retries 200, changed payload 409
Rescue planning: 201, ranked options, descending scores, non empty narration
Approval race: one 200 APPROVED, one 409 STALE_VERSION
Invalid input checks: passed
Database integrity checks: zero invalid capacity rows, zero orphan allocations
Docker builds: backend, frontend, and full Compose build passed
Runtime checks: backend healthy, health 200, truck API 200, frontend proxy 200
```

Detailed command history and evidence are in [`git-log.md`](git-log.md).

## Known limitations

* No automated unit or integration test script is included. Verification uses real Docker services and real HTTP traffic.
* No lint or format script is included.
* `prisma db push --accept-data-loss` is used for disposable prototype startup. Production deployment requires versioned migrations.
* Ollama narration latency depends on host CPU and memory. Cold starts can take several minutes.
* Authentication is intentionally excluded by the assignment scope.
* The approval endpoint demonstrates optimistic locking, but authentication and authorization are outside this prototype.
* Host port availability depends on the candidate machine.

## Assignment submission checklist

Before submission:

1. Push the complete repository to a public GitHub repository.
2. Confirm `README.md` contains `docker compose up --build`.
3. Confirm `git-log.md` is inside the repository.
4. Confirm frontend, backend, Docker Compose, Prisma, Redis, and Ollama files are present.
5. Do not attach a ZIP file if assignment instructions require a repository link.
6. Email the public repository URL to `assistant.hr@rajtechbd.com` before the stated deadline.
