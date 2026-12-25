# Pharmacy Management System

This repository starts the implementation of the requested pharmacy PWA. Phase 1 currently includes the application scaffold, FastAPI authentication foundation, role model, responsive React sign-in/application shell, SQLite development database fallback, and PostgreSQL/Docker configuration.

## Prerequisites

- Node.js 18 or newer
- Python 3.12
- PostgreSQL (production) or Docker with Docker Compose

## Local development

The default backend configuration uses SQLite (`backend/pharmacy.db`) so the application can be exercised without Docker/PostgreSQL. Docker/PostgreSQL remains the intended production configuration.

### Backend

```powershell
cd backend
.\\.venv\\Scripts\\Activate.ps1
$env:PYTHONPATH='.'
python -m uvicorn app.main:app --reload
```

API health: `http://127.0.0.1:8000/api/health`

Database health: `http://127.0.0.1:8000/api/health/database`

### Frontend

```powershell
cd frontend
npm run dev
```

Frontend: `http://127.0.0.1:5173`

### PostgreSQL with Docker

Copy `.env.example` to `.env`, set strong secrets/passwords, and run:

```powershell
docker compose up -d db
```

Set `DATABASE_URL` for the backend. Docker/PostgreSQL was not available in the inspected environment, so this setup could not be execution-tested here.

## Phase 1 status

- [x] Project structure
- [x] React responsive shell
- [x] Tailwind CSS installed/configured
- [x] FastAPI application
- [x] User role and permission/role tables
- [x] Argon2 password verification utility
- [x] JWT access/refresh token utilities and protected `/me`
- [x] Login endpoint
- [x] Development database health check
- [x] Environment-based user bootstrap script
- [x] Backend Phase 1 security tests
- [ ] Persistent refresh-token rotation/revocation
- [ ] PostgreSQL execution test (Docker/PostgreSQL unavailable)
- [ ] Full Alembic PostgreSQL migration baseline
- [ ] Full role/permission policy enforcement

To bootstrap authorized users without hardcoded production passwords, set `BOOTSTRAP_ADMIN_EMAIL`,
`BOOTSTRAP_ADMIN_PASSWORD`, `BOOTSTRAP_CASHIER_EMAIL`, and `BOOTSTRAP_CASHIER_PASSWORD`, then run:

```powershell
cd backend
$env:PYTHONPATH='.'
python scripts\bootstrap_users.py
```

### Development-only sign-in

A clearly development-only administrator can be bootstrapped with:

- Email: `admin@gmail.com`
- Password: `Dev-Admin-2026!`

Set `BOOTSTRAP_ADMIN_EMAIL` and `BOOTSTRAP_ADMIN_PASSWORD` to those values and run the bootstrap script.
These credentials must not be used or exposed in production.

Do not use the development SQLite fallback for production. Configure PostgreSQL, HTTPS, strong secrets, migrations, backups, and professional security/compliance review before production use.
