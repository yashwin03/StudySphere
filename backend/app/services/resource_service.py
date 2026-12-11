from sqlalchemy.orm import Session

from app.db.models import Resource


def create_resource(
    db: Session,
    title: str,
    description: str | None,
    file_name: str,
    file_path: str,
    file_type: str,
    subject: str | None,
    semester: int | None,
    university: str | None,
    college: str | None,
    branch: str | None,
    uploader_id: int,
    extracted_text: str | None = None,
):
    resource = Resource(
        title=title,
        description=description,
        extracted_text=extracted_text,
        file_name=file_name,
        file_path=file_path,
        file_type=file_type,
        subject=subject,
        semester=semester,
        university=university,
        college=college,
        branch=branch,
        uploader_id=uploader_id,
    )

    db.add(resource)
    db.commit()
    db.refresh(resource)

    return resource


def get_resources(
    db: Session,
    subject: str | None = None,
    semester: int | None = None,
    university: str | None = None,
    college: str | None = None,
    branch: str | None = None,
):
    query = db.query(Resource)

    if subject:
        query = query.filter(
            Resource.subject.ilike(f"%{subject}%")
        )

    if semester is not None:
        query = query.filter(
            Resource.semester == semester
        )

    if university:
        query = query.filter(
            Resource.university.ilike(f"%{university}%")
        )

    if college:
        query = query.filter(
            Resource.college.ilike(f"%{college}%")
        )

    if branch:
        query = query.filter(
            Resource.branch.ilike(f"%{branch}%")
        )

    return (
        query
        .order_by(Resource.created_at.desc())
        .all()
    )


def get_resource(
    db: Session,
    resource_id: int,
):
    return (
        db.query(Resource)
        .filter(Resource.id == resource_id)
        .first()
    )


def update_resource(
    db: Session,
    resource_id: int,
    uploader_id: int,
    title: str | None = None,
    description: str | None = None,
    subject: str | None = None,
    semester: int | None = None,
    university: str | None = None,
    college: str | None = None,
    branch: str | None = None,
):
    resource = (
        db.query(Resource)
        .filter(Resource.id == resource_id, Resource.uploader_id == uploader_id)
        .first()
    )

    if not resource:
        return None

    if title is not None:
        resource.title = title

    if description is not None:
        resource.description = description

    if subject is not None:
        resource.subject = subject

    if semester is not None:
        resource.semester = semester

    if university is not None:
        resource.university = university

    if college is not None:
        resource.college = college

    if branch is not None:
        resource.branch = branch

    db.commit()
    db.refresh(resource)

    return resource


def delete_resource(
    db: Session,
    resource_id: int,
    uploader_id: int,
):
    resource = (
        db.query(Resource)
        .filter(Resource.id == resource_id, Resource.uploader_id == uploader_id)
        .first()
    )

    if not resource:
        return None

    # Read before deleting: a deleted, committed instance can't be loaded again.
    file_path = resource.file_path

    db.delete(resource)
    db.commit()

    return file_path