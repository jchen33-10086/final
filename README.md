# Student Assignment Tracker

A local, single-student assignment tracker built with **Next.js (App Router) + TypeScript**, a
**validated JSON API** (Next.js route handlers + **Zod**), and **PostgreSQL through Prisma**,
packaged with **Docker Compose** and a named volume for persistence.

One student tracks courses, breaks assignments into dated tasks, checks tasks off in a weekly
view, and sees assignment progress update immediately.

> Local project for course ISBA2438 (Santa Clara University). Independent coursework tool —
> not affiliated with or provided by the university. All data stays on your machine.
>
> **Disclosure:** this project was built with the AI coding agent **Codex operating Viber**
> (a VibeCoach CLI assistant); see the [development log](#development-log).

---

## Contents

- [Fresh checkout](#fresh-checkout)
- [Walkthroughs](#walkthroughs)
- [HTTP API](#http-api)
- [Data model (ER diagram)](#data-model-er-diagram)
- [System diagram](#system-diagram)
- [Persistence behavior](#persistence-behavior)
- [States: empty, error, success](#states-empty-error-success)
- [Development log](#development-log)
- [License](#license)

---

## Fresh checkout

Prerequisites:

- Docker Desktop (Engine running) — Docker CLI on PATH or at
  `/Applications/Docker.app/Contents/Resources/bin`
- Node.js 20+ and npm (only needed for local Prisma/seed commands outside Docker)

```bash
git clone https://github.com/jchen33-10086/final.git student-assignment-tracker
cd student-assignment-tracker

# start everything (first build takes a few minutes)
docker compose up -d --build

# the app container automatically:
#   1. applies pending migrations   (npx prisma migrate deploy)
#   2. seeds example data only if the database is empty
#   3. starts Next.js on port 3000 (published as 3001)
```

Open **http://localhost:3001**.

| Where | Address |
|---|---|
| Weekly view | http://localhost:3001 |
| API: week view | http://localhost:3001/api/week (`?start=YYYY-MM-DD`, Monday-based) |
| API: courses | http://localhost:3001/api/courses |
| PostgreSQL (host) | `localhost:5433` — `tracker:tracker`, db `tracker` |

Stop everything with `docker compose down` — the named volume `tracker-db` keeps your data.
`docker compose down -v` erases it.

Common local commands (host, database must be up):

```bash
npm install                     # install deps + generate Prisma client
npx prisma migrate dev          # create/apply a migration during development
npm run seed                    # manual seed (no-op unless the database is empty)
```

---

## Walkthroughs

### 1. Check off a task and watch progress

1. The left grid shows the current week (Mon–Sun); every task sits on the day it is due.
2. Click a task's checkbox — it turns green with a strikethrough and the assignment card's
   progress bar recalculates immediately (optimistic update, confirmed by the server).
3. Progress is **derived**: `done tasks / total tasks` per assignment. Nothing is stored.

### 2. Add an assignment with dated tasks

1. Click **+ Add assignment**.
2. Pick a course, enter a title and a due date.
3. Add one or more tasks, each with its own calendar date, then **Create assignment**.
4. A success toast confirms it; the assignment card appears and its tasks show up in the
   day grid for their dates.

### 3. Browse related details

- Click an assignment title (or a task's assignment chip, or the **Details** button) to open
  the details dialog: course, due date, progress bar, and every task with its date.
- Inside details you can also check tasks or delete a single task (✕).

### 4. Edit and delete an assignment

- **Edit** on a card opens a dialog to change title and due date; the card, grid and any
  open details stay in sync.
- **Delete** asks for confirmation and removes the assignment and all of its tasks
  (cascade delete in PostgreSQL).

### 5. Navigate weeks

- **Prev / This week / Next** move the Monday-anchored window; tasks render on their real
  dates, so future/overdue items appear on the correct day.

---

## HTTP API

All endpoints return JSON. Validation is enforced with Zod; failures return `400` with a
human-readable message. Unknown ids return `404`; duplicate assignment title within a course
returns `409`; server/DB faults return `500` with the error text.

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/week?start=YYYY-MM-DD` | Week view (Mon–Sun days, tasks grouped by date) + assignments with derived progress |
| GET | `/api/courses` | Course list (id, name, color) for the add dialog |
| POST | `/api/assignments` | Create assignment; body `{courseId, title, dueDate, tasks:[{title, targetDate, done?}]}` |
| PATCH | `/api/assignments/:id` | Update `{title?` and/or `dueDate?}` |
| DELETE | `/api/assignments/:id` | Delete assignment (tasks cascade) |
| PATCH | `/api/tasks/:id` | Toggle `{done}`; returns the refreshed assignment (progress) |
| DELETE | `/api/tasks/:id` | Delete one task; returns the refreshed assignment (progress) |

---

## Data model (ER diagram)

```mermaid
erDiagram
    COURSE ||--o{ ASSIGNMENT : "has"
    ASSIGNMENT ||--o{ TASK : "breaks into"

    COURSE {
        string id PK "cuid"
        string name UK "unique course name"
        string color "hex, used in UI"
    }
    ASSIGNMENT {
        string id PK "cuid"
        string courseId FK "--> Course, cascade delete"
        string title
        date   dueDate "deadline"
    }
    TASK {
        string id PK "cuid"
        string assignmentId FK "--> Assignment, cascade delete"
        string title
        bool   done "progress is derived from this flag"
        date   targetDate "own calendar day in the week grid"
    }
```

- One **Course** has many **Assignments**; one **Assignment** breaks into many **Tasks**.
- Deleting a course cascades to assignments and tasks; deleting an assignment cascades to
  its tasks.
- Uniqueness: course names are unique; assignment titles are unique per course; task titles
  are unique per assignment (this also makes the seed idempotent).

## System diagram

```mermaid
flowchart LR
    subgraph browser["Browser (localhost:3001)"]
        UI["Client components\nWeekGrid · AssignmentsPanel · dialogs"]
    end
    subgraph nextjs["Next.js server (Docker: app)"]
        API["Route handlers /api/*\nZod validation · error mapping\n(400 / 404 / 409 / 500)"]
        Q["getWeekView()\nlib/data.ts"]
        P["Prisma Client"]
    end
    subgraph db["PostgreSQL 16 (Docker: db)"]
        DATA[("Named volume\ntracker-db")]
    end
    UI -- "fetch JSON" --> API
    API --> P
    Q --> P
    P --> DATA
```

- The page is a client component; **all** data flows through the HTTP API, never direct DB
  access from the browser.
- Mutations return the refreshed assignment so the UI can re-render progress instantly.

---

## Persistence behavior

- PostgreSQL stores data in the named Docker volume `tracker-db`; values survive container
  restarts, rebuilds, and Docker Desktop restarts.
- The seed is **create-only**: it runs on every app start but does nothing unless the
  database is empty. User edits — including renames and check-offs of seed records — are
  never overwritten.
- `prisma migrate deploy` applies any pending migrations on boot (e.g., on a fresh volume).

## States: empty, error, success

- **Empty** — a day with no tasks (“No tasks”), or no assignments yet (“No assignments yet.
  Add the first one”).
- **Error** — a red banner when the API/DB is unreachable with a **Retry** button; red
  toasts for failed mutations; inline red field errors in forms; API validation messages are
  surfaced verbatim.
- **Success** — green toasts for created/updated/deleted assignments and deleted tasks;
  progress bars and counts update in place.

## Development log

Factual log of how this project was built (all work local; nothing published).

- **2026-12-01 — Planning.** Agreed the domain model (Course → Assignment → Task), a
  two-pane weekly layout, and derived progress. This first step was planning only.
- **2026-12-01 — First slice.** Codex operated Viber (CLI coding assistant) to scaffold the
  Next.js App Router + TypeScript app, Prisma schema and initial migration (`init`),
  repeatable seed, weekly read-only page, `/api/courses` and `/api/week` GET routes,
  Dockerfile and Compose with the `tracker-db` named volume. Docker was unavailable at
  first; the stack was started after Docker Desktop was enabled and verified (page 200,
  both APIs 200, real sample data).
- **2026-12-01 — Interactivity iteration.** Codex operated Viber to add: FK cascade deletes
  (migration `cascade_deletes`), Zod-validated mutation APIs (assignments create/update/
  delete, tasks toggle/delete), an interactive client week view (add/edit/delete assignment,
  details dialog, task check-off with optimistic progress, week navigation), empty/error/
  success states, and a create-only seed so restarts preserve user edits. Verified with a
  12-case API round-trip test (all passing) and a restart-with-volume persistence test.
- **2026-12-01 — Documentation and recording.** README (this file), MIT license, and a
  scripted real-browser demonstration recording (kept outside the repository) covering both
  workflows, validation, reload persistence, container restart persistence, and the
  demonstrated commit SHA.
- **2026-12-01 — Publication.** With user authorization, the reviewed code, docs, license
  and this development log were published to the new public repository
  `jchen33-10086/final` (created via the GitHub API; authenticated with the local macOS
  keychain credential, never displayed). The exact pushed SHA is verified anonymously via
  `git ls-remote`. Fresh-checkout instructions above were validated by cloning the published
  repository into an isolated Compose project (separate project name, ports 3101/5533)
  before the final recording.

## License

MIT — see [LICENSE](LICENSE).
