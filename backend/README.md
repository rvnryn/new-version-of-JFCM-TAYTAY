# JFCM Portal Backend (Spring Boot + Neon)

Java 25 · Spring Boot 4.2 · Spring Data JPA · PostgreSQL (Neon)

## 1. Set up Neon

1. Create a project at [neon.com](https://neon.com).
2. In **Connection details**, copy the **pooled** connection string — its host contains `-pooler`.
3. Copy `.env.example` to `.env` and paste that string into `DATABASE_URL`.

```env
DATABASE_URL=postgresql://USER:PASSWORD@ep-xxxx-pooler.ap-southeast-1.aws.neon.tech/neondb?sslmode=require
JWT_SECRET=replace-with-a-long-random-secret-key
```

Tables are created/updated automatically on startup (`spring.jpa.hibernate.ddl-auto=update`).

## 2. Run locally

```powershell
cd C:\Users\Acsur\Desktop\VSCODE\Personal\newJFCM\backend
.\mvnw.cmd spring-boot:run
```

API runs at `http://localhost:8000`. Check `http://localhost:8000/health`.

First run seeds one admin account (only when the users table is empty):

| Email | Username | Password |
|---|---|---|
| `admin@jfcm.local` | `admin` | `Admin@12345` (override with `SEED_ADMIN_PASSWORD`) |

Set `SEED_SAMPLE_DATA=true` once if you want sample materials for testing.

## 3. Point the frontend at it

Create `frontend/.env.local`:

```env
NEXT_PUBLIC_API_URL=http://localhost:8000
```

For production, set `NEXT_PUBLIC_API_URL` to your deployed backend URL and add the
frontend origin to `CORS_ORIGINS`.

## 4. Endpoints implemented

| Method | Path | Access | Notes |
|---|---|---|---|
| GET | `/`, `/health`, `/api/v1/health` | public | Includes DB connection state |
| POST | `/auth/login` | public | Body `{ identifier, password }` → `{ access_token, user }` |
| GET/PATCH | `/auth/me` | member | Read/update full name, email, username (My account page) |
| POST | `/auth/change-password` | member | Verifies current password, stores new BCrypt hash |
| POST/DELETE | `/auth/profile-picture` | member | Stores image as a data URL in Neon |
| GET | `/users/` | admin | `?limit=100` |
| POST | `/users/` | admin | Creates a BCrypt-hashed user |
| PATCH | `/users/{id}/archive`, `/restore` | admin | Matches frontend `api.patch` |
| GET/POST | `/gdrive/{teaching,sow1,sow2}/list-files`, `/upload` | member / admin | Bytes go to Drive, metadata to Neon |
| DELETE | `/gdrive/{library}/delete-file/{fileId}` | admin | Permanent delete: removes bytes from Drive and the metadata row |
| PATCH | `/gdrive/{library}/archive-file/{fileId}`, `/restore-file/{fileId}` | admin | Reversible archive |
| GET | `/gdrive/{library}/auth/start`, `/status` | admin / member | OAuth URL + connection state |
| GET | `/gdrive/{library}/auth/callback` | public | Google redirect; validated by signed state |
| GET | `/gdrive/{library}/auth/accounts` | admin | All connected Drive accounts |
| POST | `/gdrive/{library}/auth/accounts/{id}/activate` | admin | Choose account for new uploads |
| DELETE | `/gdrive/{library}/auth/accounts/{id}` | admin | Remove one account; files stay in the library list |
| GET | `/gdrive/{library}/auth/quota` | admin | Storage usage for the active account |
| DELETE | `/gdrive/{library}/auth/disconnect` | admin | Removes the active account's tokens |
| GET | `/api/jfcm-talks/videos` | member | `{ success, count, videos }` used by dashboard |
| POST | `/api/jfcm-talks/validate-youtube`, `/upload/youtube` | member / admin | |
| DELETE | `/api/jfcm-talks/videos/{id}` | admin | Archive: marks video inactive (reversible) |
| DELETE | `/api/jfcm-talks/videos/{id}/permanent` | admin | Removes the portal record; the YouTube video itself is untouched |

Every route except health/login requires `Authorization: Bearer <token>`.

## 5. Storage model

| Content | Real storage | What Neon stores |
|---|---|---|
| Teachings, SOW 1, SOW 2 | The Google Drive folder you pick in the upload dialog (any connected account) | Title, topic, file name, size, Drive file link, owning Drive account |
| JFCM Talks | The YouTube video you link in the upload dialog | Title, topic, description, YouTube link + video ID, thumbnail |

Neon never stores file or video bytes — it is only the metadata index that powers the
library pages and the dashboard's "Recently added materials" feed.

### Google Drive setup (once per account)

`credentials.json` was copied from the old `jfcm-taytay/backend/`. Its redirect URIs already
include `http://localhost:8000/gdrive/{teaching,sow1,sow2}/auth/callback`, so no Google
Console change is needed locally. If you host the backend elsewhere, register the matching
callback URL and set `BACKEND_URL` in `.env`.

1. Sign in to the portal as an admin.
2. Open **Add teaching** or **Add module** → click **Connect Google Drive** → approve.
3. Paste the destination folder ID and upload. The file bytes are written into that Drive
   folder (`make_public=true` grants a public reader link) and the real Drive link is saved.
4. When that account runs low on storage, click **Add another Drive** and approve a second
   account. Select it with the **Use account** dropdown in the upload dialog or in
   **My Account → Connected accounts**.

Accounts are portal-wide (`shared_drive_accounts` table), not per member or per library, and
their access/refresh tokens are refreshed automatically. Only one account is active for new
uploads, but **all file metadata lives in Neon**, so files uploaded from every account remain
visible in Teachings, SOW 1, SOW 2, and the dashboard feed after you switch. The owning
account email is shown next to each file and is used for delete/archive operations. The
upload dialog shows the active account's storage usage and warns above 85%. Shared Drive /
team-drive folder IDs are supported. If Drive is not connected, upload still records metadata
and the folder link so nothing is lost.

Sign-in is enabled in `frontend/src/app/features/sign_in/page.tsx`; use
`admin@jfcm.local` / `Admin@12345` to see the admin-only upload buttons.
