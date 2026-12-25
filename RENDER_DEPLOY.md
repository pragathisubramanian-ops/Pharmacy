# Render deployment

The repository includes `render.yaml` for a three-part deployment:

- `pharmacy-postgres` — PostgreSQL database
- `pharmacy-api` — FastAPI backend
- `pharmacy-web` — React PWA static site

## Deploy

1. Push this repository to GitHub.
2. In Render, choose **New > Blueprint** and select the repository.
3. Review and create the resources.
4. Wait for PostgreSQL, the API, and the static site to finish provisioning.
5. Open `https://pharmacy-web.onrender.com`.

The Blueprint supplies `DATABASE_URL` to the API and derives `VITE_API_URL` from the API service URL. The frontend API base is normalized to end in `/api`.

## Environment checks

- API health: `https://pharmacy-api.onrender.com/api/health`
- API database health: `https://pharmacy-api.onrender.com/api/health/database`
- Set a strong `JWT_SECRET_KEY` before production use.
- Confirm the fixed frontend/backend Render names are available; rename the services and update CORS if Render assigns different names.

## Important

The current backend initializes tables with SQLAlchemy `create_all` and is not yet a complete Alembic production migration workflow. SQLite must not be used for production. PWA installation generally requires HTTPS and browser support. Offline synchronization and full PostgreSQL validation remain pending.
