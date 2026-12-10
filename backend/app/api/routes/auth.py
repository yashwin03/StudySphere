from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, EmailStr, Field, field_validator
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.services.auth_services import (
    register_user,
    login_user,
)


router = APIRouter(
    prefix="/auth",
    tags=["Authentication"],
)


MIN_PASSWORD_LENGTH = 8
MAX_PASSWORD_BYTES = 72  # bcrypt cannot hash more than 72 bytes


class RegisterRequest(BaseModel):
    name: str = Field(..., max_length=100)
    email: EmailStr
    password: str

    @field_validator("name")
    @classmethod
    def name_not_blank(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Name is required.")
        return value

    @field_validator("password")
    @classmethod
    def password_strength(cls, value: str) -> str:
        if len(value) < MIN_PASSWORD_LENGTH:
            raise ValueError(f"Password must be at least {MIN_PASSWORD_LENGTH} characters.")
        if len(value.encode("utf-8")) > MAX_PASSWORD_BYTES:
            raise ValueError("Password is too long (maximum 72 bytes).")
        return value


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(..., max_length=256)


@router.post("/register", status_code=status.HTTP_201_CREATED)
def register(
    data: RegisterRequest,
    db: Session = Depends(get_db),
):
    user = register_user(
        db=db,
        name=data.name,
        email=data.email,
        password=data.password,
    )

    if not user:
        raise HTTPException(
            status_code=400,
            detail="Email already registered",
        )

    return {
        "success": True,
        "message": "User registered successfully",
        "data": {
            "id": user.id,
            "name": user.name,
            "email": user.email,
        },
    }


@router.post("/login")
def login(
    data: LoginRequest,
    db: Session = Depends(get_db),
):
    result = login_user(
        db=db,
        email=data.email,
        password=data.password,
    )

    if not result:
        raise HTTPException(
            status_code=401,
            detail="Invalid email or password",
        )

    user = result["user"]

    return {
        "success": True,
        "message": "Login successful",
        "data": {
            "access_token": result["access_token"],
            "token_type": result["token_type"],
            "user": {
                "id": user.id,
                "name": user.name,
                "email": user.email,
            },
        },
    }