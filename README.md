# CohortStudy OS

A full stack study workspace demo built with Next.js App Router, TypeScript, Tailwind CSS, Lucide, Prisma and SQLite. It includes role based demo access, syllabus planning, a spaced repetition mistake vault, mentor doubt desk, study logs, mock test progress and editable workspace branding.

## Requirements

- Node.js 20.9+ (Node 24 works)
- npm

## Run locally

In PowerShell, from this folder:

```powershell
Copy-Item .env.example .env
npm.cmd install
npx.cmd prisma migrate dev --name init
npm.cmd run db:seed
npm.cmd run dev
```

Open http://localhost:3000. If your PowerShell policy blocks `npm`, use `npm.cmd` and `npx.cmd` as above. SQLite database is created at `prisma/dev.db` from the `file:./dev.db` datasource URL.

## Demo access

Use either one click demo button on the sign in screen. For regular email/password sign in, a new email creates a student account on first sign in; subsequent sign ins validate the bcrypt password.

| Role | Email | Password |
| --- | --- | --- |
| Student | student@cohortstudy.demo | Study123! |
| Mentor / admin | mentor@cohortstudy.demo | Study123! |

Seeding is idempotent for the included demo records. It creates Indian exam preparation sample subjects, chapters, mistakes, doubts, study sessions and mock scores.

## Useful commands

```powershell
npm.cmd run dev          # local development server
npm.cmd run build        # production build
npm.cmd run start        # serve production build
npm.cmd run db:seed      # seed demo records
npm.cmd run db:studio    # inspect SQLite data in Prisma Studio
npm.cmd run db:generate  # regenerate Prisma client
```

## Data and API

The Prisma schema stores users with bcrypt hashes, subjects/chapters, review state, doubts and replies, study sessions, tests and workspace settings. The `/api/auth`, `/api/me` and `/api/data` routes serve the UI. A signed HMAC session is held in an HTTP-only, same-site cookie. Students see their own private learning records and doubts; mentors can review all doubts and change workspace branding.

## PostgreSQL migration path

SQLite is selected to make the local demo zero friction. To migrate a deployed instance to PostgreSQL, change the Prisma datasource provider to `postgresql`, set `DATABASE_URL` to the PostgreSQL connection string, review SQLite-specific operational assumptions, then create and apply a PostgreSQL migration with `prisma migrate dev` (or `prisma migrate deploy` in deployment). Export/import existing SQLite records with a migration script before switching production traffic. The application models intentionally use standard Prisma scalar types and relations so the core schema maps cleanly to PostgreSQL.

## Production notes

This is a locally runnable client demo. Before public deployment, add session rotation and CSRF protections, rate limit authentication, validate every field against business bounds, and provision persistent backups and a managed database. Set a strong `SESSION_SECRET` (at least 32 characters) in the deployment environment.
