# JFCM Taytay — v2 (`newJFCM`)

Modern rewrite of the JFCM Taytay member portal.

## Project structure

```
newJFCM/
├── frontend/          # Next.js App Router + TypeScript + Tailwind
│   └── src/app/features/
│       ├── dashboard/
│       ├── resource-library/
│       ├── school-of-workers/
│       ├── UserManagement/
│       └── sign_in/
├── backend/           # Java 25 + Spring Boot 4.2 (Spring Data JPA)
│   ├── src/main/java/com/jfcm/portal/
│   ├── src/main/resources/application.properties
│   ├── .env.example
│   └── README.md      <-- full backend setup guide
└── docker-compose.yml
```

## Tech stack

| Layer | Choice |
|---|---|
| Frontend | Next.js (App Router), TypeScript, Tailwind, Axios, Zustand |
| Backend | Java 25, Spring Boot 4.2, Spring Data JPA, Hibernate |
| Database | Neon PostgreSQL (pooled connection string) |
| Auth | JWT bearer tokens + BCrypt password hashing |
| Validation | Jakarta Bean Validation |

## Quick start (local)

1. Create a Neon project and copy its **pooled** connection string.
2. `cd backend` → copy `.env.example` to `.env` → set `DATABASE_URL` and `JWT_SECRET`.
3. `./mvnw.cmd spring-boot:run` → API at `http://localhost:8000` (`/health`).
4. `cd frontend` → create `.env.local` with `NEXT_PUBLIC_API_URL=http://localhost:8000`.
5. `npm install && npm run dev` → portal at `http://localhost:3000`.

First run creates an admin: `admin@jfcm.local` / `Admin@12345`
(override via `SEED_ADMIN_PASSWORD`).

## Implemented

- [x] Dashboard quick access + live status
- [x] "Recently added materials" feed across teachings, JFCM Talks, SOW 1 and SOW 2
- [x] JWT login and `/auth/me`
- [x] User management (create, archive, restore)
- [x] Materials upload to multiple switchable Google Drive accounts with Drive links + metadata in Neon
- [x] Archive/restore across Teachings, SOW 1, SOW 2, JFCM Talks and user management
- [x] JFCM Talks list, YouTube validation, upload, playback and archive
- [x] Real JWT sign-in so admin-only upload buttons appear
- [x] CORS for the frontend origin
- [x] Backend smoke tests (`./mvnw.cmd test`)
- [x] Frontend type-check and production build

## To do

- [ ] Google Picker so admins can choose a folder without pasting its ID
- [ ] DB migrations (currently Hibernate `ddl-auto=update`)
- [ ] Deploy backend (Render/Fly) and frontend, then update CORS + `NEXT_PUBLIC_API_URL`
- [ ] Create real member accounts and replace seeded sample data

## Security

- JWT bearer tokens on all routes except health and login.
- BCrypt password hashes.
- Role checks (`admin`) on user management and uploads.
- Secrets kept in `backend/.env` (never committed).

See `backend/README.md` for the full endpoint list and deployment notes.
