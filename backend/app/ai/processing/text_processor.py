import re


def clean_text(text: str) -> str:
    text = text.replace("\x00", " ")

    text = re.sub(
        r"[ \t]+",
        " ",
        text,
    )

    text = re.sub(
        r"\n{3,}",
        "\n\n",
        text,
    )

    return text.strip()


# all-MiniLM-L6-v2 embeds at most 256 word-pieces and silently drops the rest.
# Academic text averages ~1.6 word-pieces per word, so 150 words (~240 tokens)
# keeps every chunk fully inside the model window. Larger chunks made most of
# each chunk invisible to semantic search.
CHUNK_SIZE_WORDS = 150
CHUNK_OVERLAP_WORDS = 30


def chunk_text(
    text: str,
    chunk_size: int = CHUNK_SIZE_WORDS,
    overlap: int = CHUNK_OVERLAP_WORDS,
) -> list[str]:

    text = clean_text(text)

    if not text:
        return []

    words = text.split()
    chunks = []
    start = 0

    while start < len(words):
        end = min(
            start + chunk_size,
            len(words),
        )

        chunk = " ".join(
            words[start:end]
        )

        if chunk:
            chunks.append(chunk)

        if end == len(words):
            break

        start = end - overlap

    return chunks