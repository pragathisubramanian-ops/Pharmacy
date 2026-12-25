# Koyeb deployment

1. Create/sign in to Koyeb and connect GitHub.
2. Create a Web Service from `pragathisubramanian-ops/Pharmacy`.
3. Select branch `main`.
4. Set Dockerfile: `pharmacy-management-system/backend/Dockerfile`.
5. Exposed port: `8080`.
6. Create an external PostgreSQL database in Neon or Supabase.
7. Add environment variables:
   - `DATABASE_URL=<PostgreSQL URL>`
   - `JWT_SECRET_KEY=<strong random secret>`
   - `JWT_ALGORITHM=HS256`
   - `CORS_ORIGINS=https://pragathisubramanian-ops.github.io`
8. Deploy and test `/api/health`.
9. Set GitHub Pages repository variable:
   - `VITE_API_URL=https://KOYEB-SERVICE-URL`
10. Redeploy GitHub Pages.

Do not commit database passwords or JWT secrets. Koyeb plan/trial/region availability and PostgreSQL external provider limits can change.
