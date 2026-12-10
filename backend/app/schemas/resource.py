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

    model_config = ConfigDict(from_attributes=True)