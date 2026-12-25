# Initial architecture

The application uses a separate React PWA frontend and FastAPI backend. PostgreSQL is the intended production database. SQLAlchemy/Alembic will own schema migrations; the initial development fallback is SQLite for environments without PostgreSQL.

Authentication is JWT-based with Argon2 password hashing. Roles are ADMIN and CASHIER. Later phases should add refresh-token rotation, protected dependencies, device/session management, audit logging, and RBAC permission enforcement.

Frontend and backend communicate through the `/api` prefix. Production deployment should use HTTPS, restricted CORS, environment-provided secrets, and non-development database credentials.
