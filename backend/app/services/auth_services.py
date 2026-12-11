from sqlalchemy import func
from sqlalchemy.orm import Session

from app.db.models import User
from app.core.security import (
    create_access_token,
    hash_password,
    verify_password,
)


_DUMMY_HASH = hash_password("timing-equaliser-not-a-real-password")


def normalize_email(email: str) -> str:
    """Emails are matched case-insensitively and stored lower-cased."""
    return email.strip().lower()


def register_user(
    db: Session,
    name: str,
    email: str,
    password: str,
):
    email = normalize_email(email)

    existing_user = (
        db.query(User)
        .filter(func.lower(User.email) == email)
        .first()
    )

    if existing_user:
        return None

    user = User(
        name=name,
        email=email,
        password_hash=hash_password(password),
    )

    db.add(user)
    db.commit()
    db.refresh(user)

    return user


def authenticate_user(
    db: Session,
    email: str,
    password: str,
):
    user = (
        db.query(User)
        .filter(func.lower(User.email) == normalize_email(email))
        .first()
    )

    if not user:
        # Spend the same time as a real check so response timing doesn't
        # reveal which email addresses have accounts.
        verify_password(password, _DUMMY_HASH)
        return None

    if len(password.encode("utf-8")) > 72:
        return None

    if not verify_password(
        password,
        user.password_hash,
    ):
        return None

    return user


def login_user(
    db: Session,
    email: str,
    password: str,
):
    user = authenticate_user(
        db=db,
        email=email,
        password=password,
    )

    if not user:
        return None

    token = create_access_token(user.id)

    return {
        "access_token": token,
        "token_type": "bearer",
        "user": user,
    }