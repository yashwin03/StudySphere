import os

from dotenv import load_dotenv


load_dotenv()


class Settings:
    DATABASE_URL: str = os.getenv("DATABASE_URL", "")
    JWT_SECRET: str = os.getenv(
        "JWT_SECRET",
        "change-this-secret",
    )
    JWT_ALGORITHM: str = os.getenv(
        "JWT_ALGORITHM",
        "HS256",
    )
    JWT_EXPIRE_MINUTES: int = int(
        os.getenv(
            "JWT_EXPIRE_MINUTES",
            "1440",
        )
    )

    # LLM provider configuration
    LLM_API_KEY: str = os.getenv("LLM_API_KEY", "")
    LLM_MODEL: str = os.getenv("LLM_MODEL", "gemini-2.0-flash")

    # CORS allowed origins
    CORS_ORIGINS: list[str] = [
        orig.strip()
        for orig in os.getenv("CORS_ORIGINS", "*").split(",")
        if orig.strip()
    ]

    # Conversation history: max user+assistant pairs included in each prompt.
    CONVERSATION_HISTORY_LIMIT: int = int(
        os.getenv("CONVERSATION_HISTORY_LIMIT", "10")
    )


settings = Settings()