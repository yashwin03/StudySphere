from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.core.auth_dependency import get_current_user
from app.db.database import get_db


router = APIRouter(
    prefix="/users",
    tags=["Users"],
)


class UpdateProfileRequest(BaseModel):
    name: str | None = None
    university: str | None = None
    college: str | None = None
    branch: str | None = None
    semester: int | None = None


@router.get("/me")
def get_my_profile(
    current_user=Depends(get_current_user),
):
    return {
        "success": True,
        "data": {
            "id": current_user.id,
            "name": current_user.name,
            "email": current_user.email,
            "university": current_user.university,
            "college": current_user.college,
            "branch": current_user.branch,
            "semester": current_user.semester,
        },
    }


@router.patch("/me")
def update_my_profile(
    data: UpdateProfileRequest,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if data.name is not None:
        current_user.name = data.name

    if data.university is not None:
        current_user.university = data.university

    if data.college is not None:
        current_user.college = data.college

    if data.branch is not None:
        current_user.branch = data.branch

    if data.semester is not None:
        current_user.semester = data.semester

    db.commit()
    db.refresh(current_user)

    return {
        "success": True,
        "message": "Profile updated successfully",
        "data": {
            "id": current_user.id,
            "name": current_user.name,
            "email": current_user.email,
            "university": current_user.university,
            "college": current_user.college,
            "branch": current_user.branch,
            "semester": current_user.semester,
        },
    }