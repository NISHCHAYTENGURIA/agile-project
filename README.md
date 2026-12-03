# AgileFlow — Agile Project & Sprint Management

Full-stack production implementation of **AgileFlow** based on [PROJECT_SPEC.md](PROJECT_SPEC.md) and `.agent/rules/`.

## Architecture & Stack

- **Frontend (`agileflow-client`):** Next.js (App Router), React, TypeScript, Tailwind CSS, Zustand (in-memory JWT + optimistic Kanban board snapshots), TanStack Query, `@dnd-kit`, Recharts, `socket.io-client`.
- **Backend (`agileflow-server`):** Node.js, Express, TypeScript, MongoDB + Mongoose (`User`, `Project`, `Sprint`, `Task`, `ActivityLog`), Socket.io (`@socket.io/redis-adapter`), Redis (`ioredis` with automatic in-memory fallback in dev/test).

## Quick Start

### 1. Start MongoDB & Redis (Docker)
```bash
docker compose up -d
```

### 2. Backend (`agileflow-server`)
```bash
cd agileflow-server
cp .env.example .env
npm install
npm run seed    # Optional: populates demo users, project AGF, sprints & tasks
npm run dev     # Starts API + Socket.io on http://localhost:5000
```

**Seeded Demo Accounts (password: `Password@2026`):**
- `admin@agileflow.io` (Global `ADMIN`)
- `po@agileflow.io` (`PRODUCT_OWNER`)
- `scrum@agileflow.io` (`SCRUM_MASTER`)
- `priya@agileflow.io` (`DEVELOPER`)
- `kabir@agileflow.io` (`DEVELOPER`)

### 3. Frontend (`agileflow-client`)
```bash
cd agileflow-client
cp .env.example .env.local
npm install
npm run dev     # Starts Next.js on http://localhost:3000
```

## Verification & Tests

```bash
# Backend typecheck, build & integration tests (uses mongodb-memory-server)
cd agileflow-server
npm run typecheck
npm run build
npm test

# Frontend typecheck & production build
cd agileflow-client
npm run typecheck
npm run build
```
