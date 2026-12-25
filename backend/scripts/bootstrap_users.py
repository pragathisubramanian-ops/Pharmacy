import os

from sqlalchemy import select

from app.core.security import hash_password
from app.database.session import SessionLocal
from app.models.user import User, UserRole


def bootstrap(email_env: str, name: str, role: UserRole) -> None:
    email = os.getenv(email_env)
    password = os.getenv(f"{email_env.removesuffix('_EMAIL')}_PASSWORD")
    if not email or not password:
        return
    with SessionLocal() as db:
        if db.scalar(select(User).where(User.email == email)):
            return
        db.add(User(email=email, full_name=name, password_hash=hash_password(password), role=role, is_active=True))
        db.commit()


if __name__ == "__main__":
    bootstrap("BOOTSTRAP_ADMIN_EMAIL", "Bootstrap Administrator", UserRole.ADMIN)
    bootstrap("BOOTSTRAP_CASHIER_EMAIL", "Bootstrap Cashier", UserRole.CASHIER)
