# Tracel (Refactor Baseline)

This repo now uses a simple two-project layout:

- `frontend/`: React + Vite UI
- `backend/`: Express + MySQL API
- `data/`: seed data for database initialization

## Quick Start

1. Ensure local MySQL is running on `127.0.0.1:3306`.
2. Configure backend DB env:
   - `copy backend\.env.example backend\.env`
   - edit `DB_USER` / `DB_PASSWORD` to your local MySQL account
3. Initialize database (first time only):
   - `cd backend && npx tsx src/scripts/initDB.ts && npm run seed`
4. Start services:
   - backend: `npm run dev:backend`
   - frontend: `npm run dev:frontend`
5. Open app:
   - Frontend: `http://localhost:5173`
   - Backend health: `http://localhost:3000/api/health`

## Root Scripts

- `npm run dev:frontend`
- `npm run dev:backend`
- `npm run build:frontend`
- `npm run build:backend`

## Local Helper Scripts

- `start-db.bat` (check local MySQL status)
- `start-backend.bat` (local backend dev)
- `start-frontend.bat` (local frontend dev)

## Quality Gates

- Backend compile: `cd backend && npm run build`
- Frontend static checks: `cd frontend && npm run typecheck && npm run lint`
- Frontend production bundle: `cd frontend && npm run build`
- CI workflow: `.github/workflows/ci.yml`

## Auth Notes

- Default seeded account: `admin / admin123`
- New users can self-register from the login page; registration auto-signs in.

## Diary Storage

- Diary payload is stored with lossless Brotli compression in backend (`payload_blob` + codec metadata).
- Search keeps using plain text index field `content_search`.

## P2 Migration

- Added migration: `backend/src/migrations/20260523_p2_indexes.sql`
- Apply manually after schema init:
  - `mysql -u <user> -p tracel < backend/src/migrations/20260523_p2_indexes.sql`
