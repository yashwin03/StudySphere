from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.core.auth_dependency import get_current_user
from app.db.academic_models import University, College, Branch
from app.db.database import get_db


router = APIRouter(
    prefix="/academic",
    tags=["Academic"],
)


class UniversityRequest(BaseModel):
    name: str


class CollegeRequest(BaseModel):
    name: str
    university_id: int


class BranchRequest(BaseModel):
    name: str
    college_id: int


@router.get("/universities")
def get_universities(
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return db.query(University).order_by(University.name).all()


@router.post("/universities")
def create_university(
    data: UniversityRequest,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    existing = (
        db.query(University)
        .filter(University.name == data.name)
        .first()
    )

    if existing:
        raise HTTPException(
            status_code=400,
            detail="University already exists",
        )

    university = University(name=data.name)

    db.add(university)
    db.commit()
    db.refresh(university)

    return university


@router.get("/colleges/{university_id}")
def get_colleges(
    university_id: int,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return (
        db.query(College)
        .filter(College.university_id == university_id)
        .order_by(College.name)
        .all()
    )


@router.post("/colleges")
def create_college(
    data: CollegeRequest,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    university = (
        db.query(University)
        .filter(University.id == data.university_id)
        .first()
    )

    if not university:
        raise HTTPException(
            status_code=404,
            detail="University not found",
        )

    college = College(
        name=data.name,
        university_id=data.university_id,
    )

    db.add(college)
    db.commit()
    db.refresh(college)

    return college


@router.get("/branches/{college_id}")
def get_branches(
    college_id: int,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return (
        db.query(Branch)
        .filter(Branch.college_id == college_id)
        .order_by(Branch.name)
        .all()
    )


@router.post("/branches")
def create_branch(
    data: BranchRequest,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    college = (
        db.query(College)
        .filter(College.id == data.college_id)
        .first()
    )

    if not college:
        raise HTTPException(
            status_code=404,
            detail="College not found",
        )

    branch = Branch(
        name=data.name,
        college_id=data.college_id,
    )

    db.add(branch)
    db.commit()
    db.refresh(branch)

    return branch