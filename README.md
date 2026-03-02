# Air Board Hierarchy Manager

This submission replaces the starter websocket demo with a full-stack board hierarchy manager. It supports persistent board creation, recursive deletion, safe board moves, a maximum nesting depth, and a React-based interface that stays synchronized across browser tabs via Socket.IO events.

## What's Included

- **Backend:** Express + TypeScript + SQLite (`better-sqlite3`)
- **Frontend:** Next.js (React) + TypeScript + React Query + Tailwind CSS
- **Interaction model:** form-based actions plus drag-and-drop board moves
- **Persistence:** SQLite database stored at `backend/data/boards.db` locally or a Docker volume in containers
- **Real-time sync:** the backend emits `board.created`, `board.moved`, and `board.deleted` events over Socket.IO; connected clients invalidate and refetch the hierarchy
- **Tests:** backend integration tests plus frontend interaction tests
- **Docker:** production and development compose files

## API Overview

- `GET /api/health`
- `GET /api/boards`
- `GET /api/boards/:id`
- `POST /api/boards`
- `PATCH /api/boards/:id/move`
- `DELETE /api/boards/:id`

Example create payload:

```json
{
  "name": "Spring Campaign",
  "parentId": 12
}
```

Example move payload:

```json
{
  "parentId": null
}
```

## Local Development

### Backend

```bash
cd backend
npm install
npm run dev
```

The backend starts on `http://localhost:3001`.

### Frontend

```bash
cd frontend
npm install
npm run dev
```

The frontend starts on `http://localhost:3000`.

## Docker

### Production-style compose

```bash
docker compose up --build
```

Services:

- Frontend: `http://localhost:3000`
- Backend: `http://localhost:3001`

This uses a named Docker volume (`board-data`) so the SQLite database persists across container restarts.

### Development compose

```bash
docker compose -f docker-compose.dev.yml up --build
```

This enables hot reloading for both services and stores development SQLite data in the `board-data-dev` volume.

## Testing and Verification

### Backend integration tests

```bash
cd backend
npm test
```

### Backend build

```bash
cd backend
npm run build
```

### Frontend typecheck

```bash
cd frontend
npm run typecheck
```

### Frontend interaction tests

```bash
cd frontend
npm test
```

### Frontend production build

```bash
cd frontend
npm run build
```

## Design Decisions, Trade-offs, and Future Work

I used SQLite to keep the persistence layer simple, portable, and easy to run in Docker without requiring external infrastructure. The backend keeps the hierarchy rules in a dedicated service layer rather than in route handlers, which makes the business logic testable and keeps the API surface thin. Recursive deletion is delegated to SQLite through a self-referential foreign key with `ON DELETE CASCADE`, while depth validation and cycle prevention are enforced in application logic before writes occur.

On the frontend, React Query is used for server state because the hierarchy is naturally request-driven and benefits from cache invalidation after mutations and socket events. The UI supports both explicit form-driven changes and drag-and-drop reparenting so a reviewer can see the system handle the same business rule through multiple interaction modes. The main trade-off is that I prioritized a dependable, depth-safe interaction model over heavier client-side state orchestration or optimistic tree rewrites. Given more time, the next improvements would be optimistic updates, pagination or virtualized rendering for very large trees, richer audit metadata, and full browser-level end-to-end coverage.
