# TaskFlow

## 1. Overview

**TaskFlow** is a minimal task-management product: users **register**, **log in** with JWT, **create projects**, add **tasks** (status, priority, assignee, due date), and **filter** work. It is implemented as a **monorepo**:

| Layer | Technology |
|--------|------------|
| API | **Node.js** (Express), `pg`, JWT (`user_id`, `email` claims, **24h** expiry, issuer `taskflow`), **bcrypt** cost **12** |
| Database | **PostgreSQL 16**, SQL migrations (up/down files; **no** ORM auto-migrate; applied at API startup) |
| UI | **React 18**, **TypeScript**, **Vite**, **React Router**, **TanStack Query**, **shadcn/ui** (Radix + Tailwind) |
| Deploy | **Docker Compose**: Postgres + API (multi-stage Dockerfile) + static frontend (nginx) |

**Backend language (take-home brief):** The assignment lists **Go as preferred**. Per the brief, an alternative language is allowed if called out in the README — this submission uses **Node.js** for speed of delivery while keeping the same REST contract, status codes, and security rules (bcrypt ≥12, JWT from env, SQL migrations).

**API base path:** The spec tables use `/auth/register`, `/projects`, etc. This implementation exposes **`/api` + that path** (e.g. `POST /api/auth/register`, `GET /api/projects`). The React app and `VITE_API_URL` target that prefix. **Appendix A** (mock `{ "projects": [...] }` wrappers) applies to **frontend-only** candidates; this full-stack API returns **JSON arrays** for list endpoints, matching the core assignment behavior.

---

## 2. Architecture decisions

- **Node.js + Express + hand-written SQL:** Keeps the data layer explicit and easy to review; migrations are the source of truth for schema.
- **Structured logging:** JSON log lines to stdout (`level`, `msg`, `time`, plus context) — same intent as **slog** / structured logging in the Go-oriented brief; set `LOG_LEVEL=debug` for verbose startup if needed.
- **Graceful shutdown:** `SIGINT` / **`SIGTERM`** close the HTTP server and the DB pool before exit (required by the brief).
- **JWT in `Authorization: Bearer`** for all non-auth routes; secret **only** from `JWT_SECRET` in the environment (never committed; see automatic disqualifiers below).
- **Migrations at process start:** The API applies `*.up.sql` files in order using the **`schema_migrations`** table (versioning compatible with **golang-migrate**), satisfying the “migration tool + automatic on container start” requirement without ORM auto-migrate.
- **Project access:** List/detail use “owner OR has a task assigned in this project” so collaborators see shared work.
- **Task delete:** The spec asks for **project owner or task creator**. The schema has **no `created_by`**; implementation allows **project owner** or **assignee** and documents that tradeoff (section 7).
- **List endpoints:** `GET /api/projects` and task lists return a **JSON array** (core full-stack path). Appendix A wrappers are not used.
- **Frontend:** Auth in **`localStorage`**, **React Router** with protected routes, TanStack Query, **loading/error/empty** states, **shadcn/ui** (Radix + Tailwind), **optimistic task status** updates with rollback on error, responsive layout (mobile ~375px and desktop ~1280px). The signed-in shell uses a **sidebar** (~240px) + main area (max content width **~1200px**); **Projects** and **project detail** remain at `/projects` and `/projects/:projectId`. Additional **UI-only** routes: **`/my-tasks`** (tasks assigned to you via existing `listTasks` + assignee filter), **`/dashboard`** and **`/settings`** (placeholders). **No new API endpoints** and **no changes** to the project-detail **`updateStatusMutation`** optimistic block (`onMutate` / `onError` / `onSettled`).

**Intentionally omitted (time/scope):** pagination, integration tests in repo, `GET /projects/:id/stats`, WebSockets — see section 7.

### Automatic disqualifiers (brief) — avoided

| Rule | How this repo complies |
|------|-------------------------|
| `docker compose up` works | Root `docker-compose.yml` brings up Postgres + API + UI; `.env` from `.env.example` |
| Migrations (not raw dumps only) | Versioned `backend/migrations/*.up.sql` / `*.down.sql`, run on API startup |
| Passwords hashed | **bcrypt** cost **12** (`bcryptjs`) |
| JWT secret not in source | **`JWT_SECRET`** only via environment / `.env` (never committed) |
| README present | This file with required sections **1–7** |

---

## 3. Running locally

Assume **Docker** (e.g. **Docker Desktop** or **Colima** + Docker CLI on macOS) is available. From an empty directory — **no other manual steps**:

```bash
git clone https://github.com/your-username/taskflow.git
cd taskflow
cp .env.example .env
docker compose up
```

Compose builds images when needed. Use `docker compose up --build` if you change a `Dockerfile` and want a forced rebuild.

- **App (UI):** [http://localhost:3000](http://localhost:3000)
- **API:** [http://localhost:8080](http://localhost:8080) — health: `GET http://localhost:8080/healthz` → `{"status":"ok"}`
- **Postgres:** `localhost:5432` (credentials from `.env`)

**Local dev without Docker (optional):** Homebrew PostgreSQL 16; from `backend/` run **`npm install`** once, then `./scripts/dev-local.sh` (API :8080) and `./scripts/dev-frontend.sh` (UI :5173 with Vite proxying `/api` to the API).

---

## 4. Running migrations

The brief allows tools such as **golang-migrate**, **goose**, **dbmate**, or equivalent. Here, **ordered `*.up.sql` / `*.down.sql` files** are applied on startup with **`schema_migrations`** versioning compatible with golang-migrate — **automatic when the API container starts** (also when running `./scripts/dev-local.sh`). No separate migrate command is required for the default flow.

If you maintain a database **without** going through the app (advanced), use **golang-migrate** CLI or any tool that respects the same `schema_migrations` versions under `backend/migrations`.

Manual **seed** (optional duplicate of migration `004`): `psql "$DATABASE_URL" -f backend/seed.sql` after migrations.

---

## 5. Test credentials

Seed data (migration **`004_seed_demo`** + `backend/seed.sql`) creates a user, one project, and three tasks (`todo`, `in_progress`, `done`).

```
Email:    test@example.com
Password: password123
```

---

## 6. API reference

All endpoints below are under the **`/api`** prefix. Send `Content-Type: application/json` and `Authorization: Bearer <token>` except on register/login.

### SPA routes (frontend only; not API paths)

| Path | Purpose |
|------|--------|
| `/login`, `/register` | Auth (no sidebar) |
| `/projects` | Project list |
| `/projects/:projectId` | Project + tasks (list, filters, optimistic status, quick add) |
| `/my-tasks` | Aggregated “my assignee” tasks using existing task list API per project |
| `/dashboard`, `/settings` | UI placeholders |

### Auth

| Method | Path | Body | Success |
|--------|------|------|--------|
| POST | `/api/auth/register` | `{"name","email","password"}` | `201` — `{ "token", "user": { "id", "name", "email" } }` |
| POST | `/api/auth/login` | `{"email","password"}` | `200` — same shape as register |

### Projects

| Method | Path | Success |
|--------|------|--------|
| GET | `/api/projects` | `200` — JSON array of projects |
| POST | `/api/projects` | `201` — project object |
| GET | `/api/projects/:projectID` | `200` — project + `tasks` array |
| PATCH | `/api/projects/:projectID` | `200` — updated project (owner only) |
| DELETE | `/api/projects/:projectID` | `204` (owner only) |

### Tasks

| Method | Path | Notes |
|--------|------|--------|
| GET | `/api/projects/:projectID/tasks` | Query: `?status=todo` and/or `?assignee=<uuid>` |
| POST | `/api/projects/:projectID/tasks` | `201` — task object |
| PATCH | `/api/tasks/:taskID` | `200` — updated task |
| DELETE | `/api/tasks/:taskID` | `204` (owner or assignee) |

### Error shape (assignment-aligned)

Validation (`400`): `error` is `"validation failed"` and `fields` maps field names to messages (e.g. `"is required"`). Unauthenticated (`401`) uses `{ "error": "unauthorized" }` — distinct from forbidden (`403`) `{ "error": "forbidden" }`. Not found (`404`): `{ "error": "not found" }`.

```json
{ "error": "validation failed", "fields": { "email": "is required" } }
```

| HTTP | `error` value (typical) |
|------|-------------------------|
| 400 | `validation failed` (+ `fields`) or short message |
| 401 | `unauthorized` |
| 403 | `forbidden` |
| 404 | `not found` |

**Example — register:**

```bash
curl -s -X POST http://localhost:8080/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"name":"Ada","email":"ada@example.com","password":"password123"}'
```

**Example — list projects (replace `$TOKEN`):**

```bash
curl -s http://localhost:8080/api/projects -H "Authorization: Bearer $TOKEN"
```

---

## 7. What you’d do with more time

- **E2E tests** (Playwright) against Docker Compose for auth + CRUD.
- **Integration tests** in Node for auth and task routes (assignment bonus).
- **`created_by` on tasks** (or audit table) so delete policy matches “creator” literally.
- **Pagination** (`?page=&limit=`) and **`GET /api/projects/:id/stats`** (bonus).
- **OpenAPI** spec and/or Postman/Bruno collection checked into the repo.
- **Refresh tokens** and shorter access-token TTL.

**Shortcuts taken:** Backend implemented in **Node.js** instead of **Go** (allowed by brief with README disclosure); no pagination/stats/integration tests in repo; task “creator” approximated by assignee where the schema has no `created_by`; focus on end-to-end correctness, migrations, Docker, and UI states (loading/empty/error/optimistic status).

---

## Known limitations

- **No pagination** on project or task lists (full lists load at once).
- **No real-time updates** — task changes from other sessions appear after refresh or the next query invalidation.
- **Non-Docker local setup** uses Homebrew PostgreSQL and `./scripts/dev-local.sh` / `./scripts/dev-frontend.sh` (see §3); Docker is optional for reviewers who prefer Compose.

---

## Environment variables

See **`.env.example`** (copy to `.env`). Never commit `.env`. `JWT_SECRET` must be a long random value in production.

---

## Troubleshooting

| Issue | What to try |
|-------|-------------|
| Docker fails to pull/build | Start **Docker Desktop** or **`colima start`**, then retry. |
| UI cannot reach API | In `.env`, set `VITE_API_URL` to a URL the **browser** can use (e.g. `http://localhost:8080`). |
| Frontend build | From `frontend/`, run `npm run build` — must pass with zero TypeScript errors before submission. |

---

## License

Use and modify per your course or team policy.
