# 0001 · Next.js operations dashboard

**Status**: In Progress
**Date**: 2026-12-25

## Summary

Move frontend from Vite React to Next.js App Router. Keep existing backend, API routes, business logic, and demo behavior. Split operations into four dashboard pages with shadcn inspired layout and UI UX Pro Max guidance.

## Requirements

1. Keep booking concurrency behavior unchanged.
2. Keep idempotency demo behavior unchanged.
3. Keep disruption and rescue behavior unchanged.
4. Keep dispatcher approval race behavior unchanged.
5. Keep truck polling and reset demo behavior unchanged.
6. Use Next.js App Router.
7. Provide four pages: overview, capacity, bookings, and rescue.
8. Proxy `/api/*` calls to existing Fastify backend.
9. Keep backend and PostgreSQL unchanged.

## Decision

Use Next.js latest compatible stable version with React and TypeScript. Use CSS design tokens and shadcn inspired primitives without changing business components or API contracts. Use route pages that compose existing client components. Use `BACKEND_URL` for server proxy target and keep browser calls on `/api`.

## Build plan

1. Replace Vite frontend manifest and entry files with Next.js files.
2. Add App Router layout, navigation, four pages, and API rewrite.
3. Move existing interactive demos into client components with unchanged request logic.
4. Add dashboard styling, responsive layout, and accessibility states.
5. Build frontend in Docker and smoke test backend API through frontend proxy.

## Consequences

Frontend port changes to 3000. Backend remains on port 4000. Existing business logic stays in backend. Next.js adds server rendering and route based page structure.
