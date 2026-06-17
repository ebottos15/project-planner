# Project Planner

A "focused", single-user project-planning calendar. Dark, horizontal week timeline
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
| `npm run db:migrate` | Apply schema + idempotent v2 (hierarchy) changes to `DATABASE_URL` |
| `npm run db:migrate:data` | One-time, idempotent: convert an existing v1 DB (phase events) into the subproject hierarchy. Skip on fresh DBs. |
| `npm run seed` | Load the seeded "Agentic Frontend" project, subprojects + people (idempotent) |
| `npm test` | Run unit tests (data layer + layout) — needs the local DB up |
| `npm run test:e2e` | Run the Playwright e2e test (run `npx playwright install chromium` once first; it auto-starts the dev server) |

## Deploy to Vercel + Vercel Postgres

1. Push this repo to GitHub and **Import** it in Vercel (Framework preset: Next.js).
2. In the Vercel dashboard → **Storage** → create a **Postgres** database (Neon).
   Attach it to the project. Vercel injects `POSTGRES_URL`, `DATABASE_URL`, etc.
3. Ensure the project has a **`DATABASE_URL`** env var set to the **pooled** connection
   string (the one ending `-pooler...neon.tech/...?sslmode=require`). If Vercel only
   provides `POSTGRES_URL`, copy its value into `DATABASE_URL`.
4. Run migrations against the cloud DB once, from your machine:
   ```bash
   DATABASE_URL="<your-neon-pooled-url>" npx tsx scripts/migrate.ts
   ```
   - **Fresh database** (no data yet): also seed it →
     `DATABASE_URL="<url>" npx tsx scripts/seed.ts`
   - **Existing v1 database** (it already had `phase` events): convert it to the new
     subproject hierarchy with the idempotent data migration →
     `DATABASE_URL="<url>" npx tsx scripts/migrate-data.ts`
     (verify on a Neon dev/branch first if you're cautious — it's safe and re-runnable,
     but it does rewrite phase events into subprojects).
5. Redeploy. The app reads/writes the same database.

The app uses a single `DATABASE_URL` for both local and production, so there is no
code change between environments.

## Data model

- **Project** — name, base colour (hex), lucide `icon`, archived. The sidebar lists
  projects (icon + colour dot); each is expandable and doubles as a filter.
- **Subproject** — a dated **phase band** inside a project (name, start/end, derived
  `shade`, order). Renders as the spanning bar on the timeline. Events optionally
  belong to a subproject; an event's accent = its subproject shade, else the project
  base colour. Subproject shades are auto-derived from the project base colour as a
  dark→light ramp (`deriveShades` in `src/lib/colors.ts`).
- **Person** — a managed list (name + initials) you assign as owners/attendees.
- **Event** — `meeting | deadline | milestone | time_off | reminder`, with start/end
  dates, notes, done flag, optional `subprojectId`. `meeting`/`time_off` can span
  multiple days; `deadline`/`milestone`/`reminder` are single-day points. (The legacy
  `phase` type is gone — phases are now subprojects.) Per-type icons/labels/styling are
  single-sourced in `src/lib/ui.ts` (`eventTypeConfig`).
- **EventAssignment** — join of event ↔ person with role `owner | attendee`.

All event/project/subproject/person types are single-sourced in `src/lib/types.ts`;
colours/palette/shade derivation in `src/lib/colors.ts`; icons/labels in `src/lib/ui.ts`.
