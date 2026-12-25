# Free-oriented deployment: GitHub Pages + Cloud Run + PostgreSQL

Recommended split:

- **Frontend:** GitHub Pages
- **Backend:** Google Cloud Run
- **Database:** Neon or Supabase PostgreSQL

Cloud Run and external database free allowances/plans change; verify current provider terms before provisioning.

## Backend

1. Create a PostgreSQL database in Neon or Supabase.
2. Copy the external PostgreSQL connection URL.
3. Build and push the backend image to Google Artifact Registry.
4. Deploy `pharmacy-management-system/backend` with the `Dockerfile`.
5. Set Cloud Run environment variables:
   - `DATABASE_URL`
   - `JWT_SECRET_KEY`
   - `JWT_ALGORITHM=HS256`
   - `CORS_ORIGINS=https://pragathisubramanian-ops.github.io`

Example commands after installing/authenticating `gcloud`:

```text
gcloud auth login
gcloud config set project PROJECT_ID
gcloud services enable run.googleapis.com artifactregistry.googleapis.com
gcloud artifacts repositories create pharmacy --repository-format=docker --location=REGION
gcloud auth configure-docker REGION-docker.pkg.dev

cd pharmacy-management-system/backend
docker build -t REGION-docker.pkg.dev/PROJECT_ID/pharmacy/pharmacy-api .
docker push REGION-docker.pkg.dev/PROJECT_ID/pharmacy/pharmacy-api

gcloud run deploy pharmacy-api \
  --image REGION-docker.pkg.dev/PROJECT_ID/pharmacy/pharmacy-api \
  --region REGION \
  --allow-unauthenticated \
  --set-env-vars DATABASE_URL="POSTGRES_URL",JWT_SECRET_KEY="STRONG_SECRET",JWT_ALGORITHM=HS256,CORS_ORIGINS="https://pragathisubramanian-ops.github.io"
```

Copy the Cloud Run service URL and test `/api/health`.

## Frontend

GitHub Pages is deployed through `.github/workflows/deploy-pages.yml`.

Set repository variable:

- `VITE_API_URL=https://CLOUD-RUN-SERVICE-URL`

The workflow builds My Pharmacy, deploys to Pages, and exposes:

- `https://pragathisubramanian-ops.github.io/Pharmacy/`

## Backend database initialization

Do not use SQLite for production. Configure `DATABASE_URL` with PostgreSQL and run migrations/bootstrap appropriately. The current backend `create_all` startup behavior is not a substitute for a reviewed Alembic migration and production user bootstrap strategy.

## Account required

This cannot be provisioned without Google Cloud/Cloud Run authorization and a PostgreSQL account/database credential. Do not place database passwords or JWT secrets in GitHub or source control.
