# Railway deployment

Railway may provide trial/credit or usage-based plans; verify current pricing and free eligibility.

## Backend

1. Sign in to Railway and create a project.
2. Deploy `pragathisubramanian-ops/Pharmacy` from GitHub.
3. Set root directory to `pharmacy-management-system/backend` or use the Dockerfile.
4. Add a Railway PostgreSQL plugin/service.
5. Set environment variables:
   - `DATABASE_URL=${{Postgres.DATABASE_URL}}`
   - `JWT_SECRET_KEY=<strong random secret>`
   - `JWT_ALGORITHM=HS256`
   - `CORS_ORIGINS=https://pragathisubramanian-ops.github.io`
6. Configure port using Railway's injected `PORT`; Dockerfile uses `PORT` with default 8080.
7. Deploy and test `/api/health`.

## Frontend

Set GitHub Pages repository variable:

- `VITE_API_URL=https://YOUR-RAILWAY-BACKEND-Domain`

Redeploy GitHub Pages.

Do not commit secrets or database URLs.
