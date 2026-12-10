import os

from dotenv import load_dotenv


load_dotenv()


_INSECURE_SECRETS = {
    "",
    "change-this-secret",
    "change-this-to-a-secure-random-secret-in-production",
}


def _require_jwt_secret() -> str:
    secret = os.getenv("JWT_SECRET", "")
    if secret in _INSECURE_SECRETS:
        # Signing tokens with a publicly known default lets anyone forge a
        # login for any user, so refuse to start instead of falling back.
        raise RuntimeError(
            "JWT_SECRET is missing or still set to the example value. "
            "Set it in backend/.env to a long random string, e.g. the output of: "
            "python -c \"import secrets; print(secrets.token_urlsafe(48))\""
        )
    return secret


class Settings:
    DATABASE_URL: str = os.getenv("DATABASE_URL", "")
    JWT_SECRET: str = _require_jwt_secret()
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
        for orig in os.getenv(
            "CORS_ORIGINS",
            "http://127.0.0.1:5173,http://localhost:5173",
        ).split(",")
        if orig.strip() and orig.strip() != "*"
    ] or ["http://127.0.0.1:5173", "http://localhost:5173"]

    # Conversation history: max user+assistant pairs included in each prompt.
    CONVERSATION_HISTORY_LIMIT: int = int(
        os.getenv("CONVERSATION_HISTORY_LIMIT", "10")
    )

    # Cosine similarity below which a retrieved chunk is treated as unrelated.
    # all-MiniLM-L6-v2 is noisy: on real course notes relevant questions score
    # ~0.3-0.5, clearly unrelated ones ~0.0-0.13, with overlap in between. A low
    # cut-off only drops the clearly unrelated; the LLM grounding rules do the rest.
    SEARCH_MIN_SCORE: float = float(os.getenv("SEARCH_MIN_SCORE", "0.15"))

    # Upper bound on results a client may request from semantic search.
    SEARCH_MAX_TOP_K: int = 20


settings = Settings()