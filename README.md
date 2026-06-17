# Project Planner

A focused, single-user project-planning calendar. Dark, horizontal week timeline
with colour-coded projects, multiday phase bars, meetings, deadlines and time-off —
everything autosaves instantly to Postgres.

> Built with Next.js (App Router, TypeScript), Drizzle ORM, and Vercel Postgres / Neon.

## Local development

Requires Node 20+ and Docker (for local Postgres).

```bash
# 1. Install deps
npm install

# 2. Start local Postgres (Docker)
docker compose up -d

# 3. Configure env (defaults already point at the docker DB)
cp .env.example .env.local

# 4. Create tables + load the seed data
npm run db:migrate
npm run seed

# 5. Run it
npm run dev          # http://localhost:3000
```

### Scripts

| Script | Purpose |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` | Production build (what Vercel runs) |
| `npm run db:generate` | Regenerate SQL migrations from the Drizzle schema |
| `npm run db:migrate` | Apply migrations to `DATABASE_URL` |
| `npm run seed` | Load the seeded "Agentic Frontend" project + people (idempotent) |
| `npm test` | Run unit tests (data layer + layout) — needs the local DB up |
| `npm run test:e2e` | Run the Playwright e2e test (run `npx playwright install chromium` once first; it auto-starts the dev server) |

## Deploy to Vercel + Vercel Postgres

1. Push this repo to GitHub and **Import** it in Vercel (Framework preset: Next.js).
2. In the Vercel dashboard → **Storage** → create a **Postgres** database (Neon).
   Attach it to the project. Vercel injects `POSTGRES_URL`, `DATABASE_URL`, etc.
3. Ensure the project has a **`DATABASE_URL`** env var set to the **pooled** connection
   string (the one ending `-pooler...neon.tech/...?sslmode=require`). If Vercel only
   provides `POSTGRES_URL`, copy its value into `DATABASE_URL`.
4. Run migrations + seed against the cloud DB once, from your machine:
   ```bash
   DATABASE_URL="<your-neon-pooled-url>" npm run db:migrate
   DATABASE_URL="<your-neon-pooled-url>" npm run seed
   ```
   (Or run `npm run db:migrate` locally with `.env.local` pointed at the Neon URL.)
5. Redeploy. The app reads/writes the same database.

The app uses a single `DATABASE_URL` for both local and production, so there is no
code change between environments.

## Data model

- **Project** — name, colour, archived. Events belong to a project; its colour drives
  the event accent. The sidebar list doubles as a colour-coded filter.
- **Person** — a managed list (name + initials) you assign as owners/attendees.
- **Event** — `meeting | deadline | time_off | phase`, with start/end dates, notes,
  done flag. `phase`/`time_off` can span multiple days (rendered as bars); `meeting`
  and `deadline` are single-day.
- **EventAssignment** — join of event ↔ person with role `owner | attendee`.

All event/project/person types are single-sourced in `src/lib/types.ts`.
