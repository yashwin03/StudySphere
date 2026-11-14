"""
Pydantic schemas for the Study Prompt API.
"""

from pydantic import BaseModel


class StudyPromptResponse(BaseModel):
    resource_id: int
    title: str
    prompt: str
    character_count: int
    extracted_text_length: int

    class Config:
        from_attributes = True
