from pydantic import BaseModel, Field


class ChatRequest(BaseModel):
    question: str = Field(
        ...,
        min_length=1,
        description="The study question to answer.",
    )
    resource_id: int | None = Field(
        default=None,
        description=(
            "Optional resource ID. When provided, only content from "
            "that specific resource is used to answer the question."
        ),
    )
    top_k: int = Field(
        default=5,
        ge=1,
        le=20,
        description="Number of chunks to retrieve from the vector store.",
    )


class ChatSource(BaseModel):
    resource_id: int
    score: float
    title: str | None = None


class ChatResponse(BaseModel):
    question: str
    answer: str
    sources: list[ChatSource]
