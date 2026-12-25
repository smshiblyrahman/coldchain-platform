# AI Coding Agent Log

## Submission record

Project: ColdChain Ops Console
Assessment: RajTech BD Limited, First Round Scenario Based Technical Assignment
Role: Mid Level TypeScript Backend Engineer
AI coding agent: Claude Code, used through Claude.ai chat and the Zed coding agent
Date: December 25, 2026

This file records the AI assisted development work, decisions, commands, failures, fixes, and verification results. The work was performed in a web chat and editor session, not through a terminal based AI agent. Therefore no raw AI agent stdout transcript exists. Command output below records commands actually run during development and verification. No secrets, tokens, or personal data are included.

## 1. Assignment requirements used

The implementation followed the candidate email and attached technical assignment brief.

The assignment required:

* TypeScript frontend and backend.
* One command Docker setup.
* Core business logic only.
* No authentication requirement.
* Public repository containing frontend, backend, and Docker configuration.
* README with the command needed after `git pull`.
* This `git-log.md` file documenting AI assisted development.

The core scenarios implemented and verified were:

* Atomic cold chain capacity booking under concurrency.
* Idempotent booking retries and payload conflict detection.
* Cooling failure rescue planning.
* Deterministic rescue ranking with advisory AI narration.
* Optimistic locking for competing dispatcher approvals.

## 2. Initial design and scaffold

The initial design selected:

* Frontend: React, later migrated to Next.js App Router, TypeScript.
* Backend: NestJS with the Fastify adapter, TypeScript.
* Database: PostgreSQL with Prisma.
* Idempotency store: Redis.
* Local AI narration: Ollama.
* Local orchestration: Docker Compose.

Initial backend structure included:

* `backend/prisma/schema.prisma`
* `backend/src/services/bookingService.ts`
* `backend/src/services/rescueSolver.ts`
* `backend/src/services/rescueNarrator.ts`
* `backend/src/lib/idempotency.ts`
* `backend/src/controllers/`
* `backend/src/seed.ts`

Initial frontend structure included:

* Dashboard overview.
* Live truck capacity.
* Booking concurrency demo.
* Idempotency retry demo.
* Disruption and rescue triage workflow.

## 3. Docker and backend debugging history

### 3.1 Prisma JSON typing

Problem: Prisma JSON fields rejected nested object literals containing arrays.

Fix: serialize and parse audit payloads before persistence so values match Prisma JSON input types.

Affected logic:

* Booking audit records.
* Rescue plan audit records.

### 3.2 Prisma on Alpine Linux

Problem: Prisma engine could not start correctly in the Alpine container because OpenSSL support was missing.

Observed error included:

```text
Could not parse schema engine response
```

Fixes:

* Added `openssl` to `backend/Dockerfile`.
* Added the Linux musl Prisma binary target in `schema.prisma`.

### 3.3 Database startup

Problem: `prisma migrate deploy` could not run because this prototype did not contain migration files.

Decision: use the existing prototype startup flow:

```bash
prisma db push --accept-data-loss
npm run db:seed
npm start
```

This is suitable for the disposable local assessment environment. A production migration history would be required for deployment beyond this prototype.

### 3.4 Host port conflicts

Existing host services occupied common ports.

Host mappings were changed to:

```text
PostgreSQL 5433:5432
Redis       6380:6379
Ollama      11435:11434
Backend     5001:5000
Frontend    3000:3000
```

Internal Docker service addresses remain:

```text
postgres:5432
redis:6379
ollama:11434
backend:5000
```

### 3.5 Docker network recovery

A forced interruption during container teardown caused a stale Docker network and temporary service name resolution failures.

The local recovery command used during development was:

```bash
docker compose down -v --remove-orphans
docker network prune -f
```

This command was used only during local recovery. It is not required for normal startup and is not part of the submission run command.

### 3.6 PostgreSQL enum comparison

Problem: raw SQL compared a PostgreSQL enum column with an untyped text parameter.

Observed error:

```text
operator does not exist: "TempZone" = text
```

Fix in `bookingService.ts`:

```sql
$tempZone::"TempZone"
```

This preserves typed enum comparison while keeping the transaction query parameterized.

## 4. Business logic implementation

### 4.1 Atomic booking allocation

Implemented in:

```text
backend/src/services/bookingService.ts
```

Behavior:

* Runs in one PostgreSQL transaction.
* Locks active compatible trucks with `FOR UPDATE SKIP LOCKED`.
* Allocates across multiple trucks when required.
* Creates booking and allocation rows in the same transaction.
* Increments truck usage in the same transaction.
* Rolls back all writes when total capacity is insufficient.
* Writes an audit record after successful booking.

### 4.2 Idempotency

Implemented in:

```text
backend/src/lib/idempotency.ts
backend/src/controllers/booking.controller.ts
```

Behavior:

* Requires `Idempotency-Key`.
* Stores body hash and response in Redis.
* Returns cached response for exact retries.
* Rejects changed payloads with `409 IDEMPOTENCY_CONFLICT`.
* Uses the database unique constraint on `Booking.idempotencyKey`.
* Recovers the committed booking when concurrent identical requests race.
* Rejects concurrent same key requests with different payloads without returning `500`.
* Uses canonical object key ordering before hashing, so reordered JSON properties remain semantically identical.
* Rejects blank keys and keys longer than 256 characters.

### 4.3 Rescue planning

Implemented in:

```text
backend/src/services/rescueSolver.ts
backend/src/services/rescueNarrator.ts
backend/src/controllers/disruption.controller.ts
```

Behavior:

* Filters candidates by compatible temperature zone.
* Requires enough spare capacity for stranded pallets.
* Scores route compatibility and ETA deterministically.
* Sorts candidates by descending score.
* Uses Ollama only for human readable narration.
* Keeps AI outside the decision and ranking path.
* Uses deterministic fallback narration when Ollama is unavailable.
* Validates that an approval option belongs to the submitted rescue plan.

### 4.4 Optimistic dispatcher approval

Approval uses one atomic PostgreSQL update with:

```text
plan ID
current version
PROPOSED status
```

One simultaneous approval succeeds. The other receives:

```json
{"error":"STALE_VERSION"}
```

The endpoint returns `200 OK` for the winner.

### 4.5 Reset behavior

Implemented in:

```text
backend/src/controllers/admin.controller.ts
```

Reset behavior:

* Deletes bookings and allocations.
* Deletes disruptions and rescue plans.
* Deletes audit logs.
* Restores active truck capacity.
* Clears Redis idempotency records.
* Creates a capacity distribution that supports rescue demonstrations.

## 5. Frontend work

The frontend was migrated from the initial Vite implementation to Next.js App Router.

Removed obsolete Vite files:

```text
frontend/vite.config.ts
frontend/index.html
frontend/src/main.tsx
frontend/src/App.tsx
```

Added or maintained pages:

```text
/
/capacity
/bookings
/rescue
```

Improved UI areas:

* Dashboard shell.
* Responsive sidebar.
* Sidebar collapse and expand control.
* Dashboard cards.
* Capacity progress bars.
* Status pills.
* Loading and disabled button states.
* Focus states.
* Responsive grid behavior.
* Accessibility labels for interactive controls.

Fixed content overflow caused by using a viewport width inside a layout that already contained a sidebar. Main content now uses the remaining flex width with `min-width: 0`.

## 6. Frontend proxy debugging

Problem: frontend API requests returned no data after Docker startup.

Cause: Next.js rewrites were built before the runtime `BACKEND_URL` value was available. The build could use the fallback backend port.

Fixes:

* Added `BACKEND_URL` build argument to `frontend/Dockerfile`.
* Passed `BACKEND_URL=http://backend:5000` from Docker Compose.
* Kept browser API calls on `/api/*`.

Verified both direct backend and frontend proxy responses.

## 7. Infrastructure documentation

Added:

```text
infra/README.md
```

The file documents:

* Service topology.
* Internal and host ports.
* Startup order.
* Health verification.
* Reset behavior.
* Volume reset warning.

Added Docker Compose backend health checks. Frontend now waits for a healthy backend before startup.

The health check uses `127.0.0.1` instead of `localhost` because Alpine resolved `localhost` to IPv6 while the backend listened on IPv4.

## 8. Commands run

### Build and startup

```bash
docker compose config
docker compose build frontend
docker compose build backend frontend
docker compose build
docker compose up -d
docker compose ps
docker compose logs backend --tail=80
```

### Health and API verification

```bash
curl http://localhost:5001/health
curl http://localhost:5001/trucks
curl http://localhost:5001/docs
curl http://localhost:3000
curl http://localhost:3000/api/trucks
```

### Database inspection

```bash
docker compose exec -T postgres psql -U coldchain -d coldchain -c 'SELECT COUNT(*) FROM "Booking";'
docker compose exec -T postgres psql -U coldchain -d coldchain -c 'SELECT COUNT(*) FROM "BookingAllocation";'
docker compose exec -T postgres psql -U coldchain -d coldchain -c 'SELECT COUNT(*) FROM "RescuePlan";'
```

### Core verification commands

```bash
curl -X POST http://localhost:5001/admin/reset-demo
curl http://localhost:5001/trucks
curl -X POST http://localhost:5001/bookings
curl -X POST http://localhost:5001/disruptions
curl -X POST http://localhost:5001/rescue-plans/<id>/approve
```

The concurrent requests were executed with Python standard library HTTP clients and `ThreadPoolExecutor` so each request used a real HTTP connection to the running Docker services.

## 9. Verification results

### 9.1 Final comprehensive core run

Reset response:

```json
{"ok":true,"trucksReset":8,"idempotencyCacheCleared":true}
```

Atomic booking:

```text
Initial FROZEN_MINUS20 spare capacity: 49
Ten concurrent requests: 201, 201, 201, 409, 409, 409, 409, 409, 409, 409
Confirmed pallets: 9
Oversell: false
```

Idempotency:

```text
Original: 201
Exact retry 1: 200
Exact retry 2: 200
Exact retry 3: 200
Changed payload: 409 IDEMPOTENCY_CONFLICT
Replay response bodies: identical
```

Rescue planning:

```text
Status: 201
Latency: 27.863 seconds
Options: 3
Scores: 97, 61, 61
Ranking: descending
Narration: non-empty
```

Approval race:

```text
Statuses: 200, 409
Winner: APPROVED
Loser: STALE_VERSION
```

### 9.2 Adversarial checks

```text
Missing booking body: 400
Zero pallet count: 400
Fractional pallet count: 400
Unknown temperature zone: 400
Missing idempotency key: 400
Blank idempotency key: 400
Unknown truck: 404
Invalid disruption type: 400
Invalid rescue option: 404
Invalid capacity rows: 0
Orphan allocations: 0
```

Concurrent idempotency checks:

```text
Same key, same payload: 201, 200
Same key, different payload: 201, 409 IDEMPOTENCY_CONFLICT
Reordered JSON properties: 201, 200
```

## 10. Build results

Backend build:

```bash
docker compose build backend
```

Result: PASS.

Frontend build:

```bash
docker compose build frontend
```

Result: PASS.

Full build:

```bash
docker compose build
```

Result: PASS.

Runtime health:

```text
PostgreSQL: healthy
Backend: healthy
Redis: running
Ollama: running
Frontend: running
GET /health: 200
GET /api/trucks: 200
```

## 11. Known limitations

* The repository does not currently contain an automated unit or integration test script.
* The repository does not currently contain lint or format scripts.
* Verification uses real Docker services and real HTTP traffic instead of mocks.
* Ollama latency depends on local CPU and memory. Cold starts can take several minutes.
* The local prototype uses `prisma db push` instead of a production migration history.
* Authentication is intentionally not implemented because the assignment scope excludes it.
* The approval audit record stores the approved option and actor, while approval authorization is intentionally outside the no authentication prototype scope.

## 12. Submission run command

After cloning or pulling the repository, run:

```bash
docker compose up --build
```

Open:

```text
Frontend: http://localhost:3000
Backend: http://localhost:5001
Swagger: http://localhost:5001/docs
Health: http://localhost:5001/health
```

## 13. Evidence integrity statement

This file does not claim universal correctness. It records the local Docker environment, actual endpoints, actual commands, observed responses, fixes, and known limitations. The verification evidence covers the core business guarantees and adversarial cases listed above. It does not replace review of deployment specific infrastructure, authentication, production secrets, or an automated CI test suite.

## 14. Submission readiness verdict

Status: PASS for the local prototype acceptance run.

Verified submission requirements:

* TypeScript frontend and backend are present.
* `docker compose up --build` is the documented single startup command.
* `README.md` explains startup, endpoints, and core behavior.
* This `git-log.md` records the AI assisted development history, commands, defects, fixes, and evidence.
* PostgreSQL, Redis, Ollama, backend, and frontend start through Docker Compose.
* Atomic booking, idempotency, deterministic rescue ranking, AI narration, and optimistic locking pass real HTTP verification.

The repository still needs to be pushed to a public GitHub repository before email submission. This local workspace has no `.git` directory, so no Git commit history is claimed here. The development log is intentionally reconstructed from the Claude.ai and Zed session because no raw terminal AI agent transcript was generated.

Recommended email attachments and links:

* Public GitHub repository URL.
* Repository `README.md`.
* Repository `git-log.md`.
* No ZIP attachment, matching the assignment instructions.
