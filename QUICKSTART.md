# Quick Start — newJFCM with Neon

## What you have

- `frontend/` — Next.js member portal (dashboard, teachings, talks, SOW, user management)
- `backend/` — Java 25 / Spring Boot 4.2 API backed by Neon PostgreSQL

## 1. Neon (2 minutes)

1. Sign in at [neon.com](https://neon.com) and create a project.
2. Copy the **pooled** connection string from **Connection details** (host ends in `-pooler`).
3. In `backend/`:

```powershell
Copy-Item .env.example .env
```

Edit `.env`:

```env
DATABASE_URL=postgresql://USER:PASSWORD@ep-xxxx-pooler.REGION.aws.neon.tech/neondb?sslmode=require
JWT_SECRET=a-long-random-secret-at-least-32-characters
```

Tables are created automatically on first start.

## 2. Backend

```powershell
cd C:\Users\Acsur\Desktop\VSCODE\Personal\newJFCM\backend
.\mvnw.cmd spring-boot:run
```

Verify: `http://localhost:8000/health` → `{"status":"ok","database":"connected"}`.

First login: `admin@jfcm.local` / `Admin@12345`. Signing in is required before the
admin-only **ADD TEACHING**, **ADD MODULE**, and **ADD TALK** buttons appear.

## 3. Frontend

Create `frontend/.env.local`:

```env
NEXT_PUBLIC_API_URL=http://localhost:8000
```

```powershell
cd ..\frontend
npm install
npm run dev
```

Open `http://localhost:3000/features/dashboard`.

## 4. Connect Google Drive (for file uploads)

1. Sign in as the seeded admin, open **Add teaching** or **Add module**.
2. Click **Connect Google Drive** and approve the Google consent screen. The account is
   portal-wide, so Teachings, SOW 1, and SOW 2 can all use it.
3. Paste the destination folder ID, then upload — the file is written into that Drive folder.
4. If storage fills up, click **Add another Drive** to connect a second account and select it
   for new uploads. Files from the first account stay visible in every library.

`backend/credentials.json` is already copied from the old project. For a hosted backend,
register `<BACKEND_URL>/gdrive/{teaching,sow1,sow2}/auth/callback` in Google Console and
set `BACKEND_URL` / `FRONTEND_URL` in `backend/.env`.

## 5. See live data

- Set `SEED_SAMPLE_DATA=true` in `backend/.env` on a fresh database, then restart the backend.
- The dashboard's **Recently added materials** will show sample teaching, SOW 1, SOW 2 and talk items.
- Set it back to `false` afterwards.

## 6. Verify everything

```powershell
# backend
.\mvnw.cmd clean test

# frontend
npm run type-check
npm run build
```

## 7. Docker (optional)

```powershell
# from newJFCM root, after creating backend/.env
docker compose up --build
```

## Common issues

| Symptom | Fix |
|---|---|
| `database: unavailable` in `/health` | Check `DATABASE_URL` uses the pooled Neon string and includes `sslmode=require`. |
| 401 on every page | Token missing/expired. Sign in, or check `JWT_SECRET` is unchanged between restarts. |
| Dashboard shows "Preview only" | No token in `localStorage`; enable the login call in `sign_in/page.tsx`. |
| CORS error in browser | Add your frontend origin to `CORS_ORIGINS` in `backend/.env`. |

Full API list: `backend/README.md`.
