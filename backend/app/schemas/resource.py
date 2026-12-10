from datetime import datetime

from pydantic import BaseModel, ConfigDict


class ResourceResponse(BaseModel):
    id: int
    title: str
    description: str | None
    file_name: str
    file_type: str
    subject: str | None
    semester: int | None
    university: str | None
    college: str | None
    branch: str | None
    uploader_id: int
    uploader_name: str | None = None
    created_at: datetime | None = None

    model_config = ConfigDict(from_attributes=True)