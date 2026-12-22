# PNC Padel

- `frontend/` is the Next.js site.
- `backend/` is the Express and PostgreSQL API: player accounts, pair invites, payments, notifications and the admin portal.

## Frontend

```bash
cd frontend
npm install
npm run dev
```

The site runs at http://localhost:3000. See `frontend/README.md` for pages, environment variables, and launch notes.

## Backend

```bash
cd backend
cp .env.example .env
npm install
npm run dev
```

The database is PostgreSQL on the VPS. Start the SSH tunnel with `npm run tunnel` in `backend/`, then start the server. The server listens on port 4000.
